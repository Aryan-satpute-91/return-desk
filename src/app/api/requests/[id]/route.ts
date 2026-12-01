import { ApiError, errorResponse, readJson, rejectUnknownFields } from "@/lib/api-errors";
import { pool } from "@/lib/db";
import { REQUEST_STATUSES, type RequestStatus } from "@/lib/types";
import { parseRefundAmount, parseRequestInput, parseResolution } from "@/lib/validation";

export const runtime = "nodejs";

const columns = `
  r.id::text AS id,
  r.reference AS reference,
  r.customer_name AS "customerName",
  r.customer_email AS "customerEmail",
  r.customer_phone AS "customerPhone",
  r.order_number AS "orderNumber",
  r.item_name AS "itemName",
  r.quantity AS quantity,
  r.reason AS reason,
  r.status AS status,
  r.resolution AS resolution,
  r.refund_amount::float8 AS "refundAmount",
  r.created_at AS "createdAt",
  r.updated_at AS "updatedAt",
  (SELECT count(*)::int FROM request_notes n WHERE n.request_id = r.id) AS "noteCount"
`;

type RouteContext = { params: Promise<{ id: string }> };
type RequestRow = {
  status: RequestStatus;
  resolution: "Refund" | "Replacement" | "Store Credit" | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  order_number: string;
  item_name: string;
  quantity: number;
  reason: string;
  refund_amount: string | null;
};

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  try {
    const id = parseId((await context.params).id);
    const { rows } = await pool.query(`SELECT ${columns} FROM return_requests r WHERE r.id = $1 AND r.removed_at IS NULL`, [id]);
    if (!rows.length) throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found or is no longer on the desk.");

    const notes = await pool.query(
      `SELECT id::text AS id, author, body, created_at AS "createdAt"
       FROM request_notes WHERE request_id = $1 ORDER BY created_at ASC, id ASC`,
      [id],
    );
    return Response.json({ data: { ...rows[0], notes: notes.rows } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const client = await pool.connect();
  try {
    const id = parseId((await context.params).id);
    const body = await readJson(request);
    const allowed = [
      "customerName", "customerEmail", "customerPhone", "orderNumber", "itemName", "quantity", "reason",
      "status", "resolution", "refundAmount",
    ];
    rejectUnknownFields(body, allowed);
    if (!Object.keys(body).length) throw new ApiError(400, "EMPTY_PATCH", "Include at least one field to update.");

    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT * FROM return_requests WHERE id = $1 AND removed_at IS NULL FOR UPDATE",
      [id],
    );
    if (!rows.length) throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found or is no longer on the desk.");
    const current = rows[0] as RequestRow;
    const hasDetailFields = ["customerName", "customerEmail", "customerPhone", "orderNumber", "itemName", "quantity", "reason"]
      .some((field) => Object.hasOwn(body, field));
    const hasDecisionFields = Object.hasOwn(body, "resolution") || Object.hasOwn(body, "refundAmount");

    if (hasDetailFields && (current.status === "Approved" || current.status === "Rejected" || current.status === "Completed")) {
      throw new ApiError(409, "REQUEST_LOCKED", "Customer and item details are locked after a request is decided.");
    }
    if (hasDetailFields && Object.hasOwn(body, "status")) {
      throw new ApiError(409, "REQUEST_LOCKED", "Update request details before changing its status.");
    }

    const detailInput = hasDetailFields
      ? parseRequestInput({
          customerName: body.customerName ?? current.customer_name,
          customerEmail: body.customerEmail ?? current.customer_email,
          customerPhone: Object.hasOwn(body, "customerPhone") ? body.customerPhone : current.customer_phone,
          orderNumber: body.orderNumber ?? current.order_number,
          itemName: body.itemName ?? current.item_name,
          quantity: body.quantity ?? current.quantity,
          reason: body.reason ?? current.reason,
        })
      : null;

    let nextStatus = current.status;
    if (Object.hasOwn(body, "status")) {
      if (!REQUEST_STATUSES.includes(body.status as RequestStatus)) {
        throw new ApiError(422, "VALIDATION_ERROR", "Choose a valid request status.", { status: "Choose a listed status" });
      }
      nextStatus = body.status as RequestStatus;
      if (!isLegalTransition(current.status, nextStatus)) {
        throw new ApiError(409, "INVALID_STATUS_TRANSITION", `A request cannot move from ${current.status} to ${nextStatus}.`);
      }
    }

    let resolution = current.resolution;
    let refundAmount = current.refund_amount;
    if (hasDecisionFields) {
      if (nextStatus !== "Approved" || current.status !== "In Review") {
        throw new ApiError(409, "RESOLUTION_REQUIRES_APPROVAL", "Choose a resolution while approving a request in review.");
      }
      resolution = parseResolution(body.resolution);
      if (resolution === "Refund") {
        refundAmount = parseRefundAmount(body.refundAmount);
      } else {
        if (Object.hasOwn(body, "refundAmount") && body.refundAmount !== null && body.refundAmount !== "") {
          throw new ApiError(422, "VALIDATION_ERROR", "A refund amount can only be recorded for a refund resolution.", {
            refundAmount: "Leave blank for this resolution",
          });
        }
        refundAmount = null;
      }
    }
    if (nextStatus === "Approved" && current.status !== "Approved" && !resolution) {
      throw new ApiError(422, "RESOLUTION_REQUIRED", "Choose a refund, replacement, or store credit resolution before approving.", {
        resolution: "Required to approve",
      });
    }

    if (detailInput) {
      await client.query(
        `UPDATE return_requests SET
          customer_name = $2, customer_email = $3, customer_phone = $4, order_number = $5,
          item_name = $6, quantity = $7, reason = $8
         WHERE id = $1`,
        [id, detailInput.customerName, detailInput.customerEmail, detailInput.customerPhone, detailInput.orderNumber,
          detailInput.itemName, detailInput.quantity, detailInput.reason],
      );
    }

    await client.query(
      "UPDATE return_requests SET status = $2, resolution = $3, refund_amount = $4 WHERE id = $1",
      [id, nextStatus, resolution, refundAmount],
    );
    const updated = await client.query(`SELECT ${columns} FROM return_requests r WHERE r.id = $1`, [id]);
    await client.query("COMMIT");
    return Response.json({ data: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    return errorResponse(error);
  } finally {
    client.release();
  }
}

export async function DELETE(_request: Request, context: RouteContext): Promise<Response> {
  const client = await pool.connect();
  try {
    const id = parseId((await context.params).id);
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT status FROM return_requests WHERE id = $1 AND removed_at IS NULL FOR UPDATE",
      [id],
    );
    if (!rows.length) throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found or is no longer on the desk.");
    if (rows[0].status !== "Open" && rows[0].status !== "Rejected") {
      throw new ApiError(409, "REMOVAL_NOT_ALLOWED", "Only open or rejected requests can be removed from the desk.");
    }
    await client.query("UPDATE return_requests SET removed_at = now() WHERE id = $1", [id]);
    await client.query("COMMIT");
    return Response.json({ data: { removed: true } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    return errorResponse(error);
  } finally {
    client.release();
  }
}

function isLegalTransition(from: RequestStatus, to: RequestStatus): boolean {
  const transitions: Record<RequestStatus, RequestStatus[]> = {
    Open: ["In Review"],
    "In Review": ["Approved", "Rejected"],
    Approved: ["Completed"],
    Rejected: [],
    Completed: [],
  };
  return transitions[from].includes(to);
}

function parseId(value: string): string {
  if (!/^[1-9]\d{0,18}$/.test(value)) throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found.");
  try {
    if (BigInt(value) > BigInt("9223372036854775807")) throw new Error("out of range");
  } catch {
    throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found.");
  }
  return value;
}
