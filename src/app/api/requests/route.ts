import { NextRequest } from "next/server";
import { ApiError, errorResponse, readJson, rejectUnknownFields } from "@/lib/api-errors";
import { pool } from "@/lib/db";
import { REQUEST_REASONS, REQUEST_STATUSES, type RequestReason, type RequestStatus, type RequestStats } from "@/lib/types";
import { parseRequestInput } from "@/lib/validation";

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

const sortColumns: Record<string, string> = {
  created: "r.created_at",
  updated: "r.updated_at",
  reference: "r.reference",
  customer: "r.customer_name",
  status: "r.status",
};

export async function GET(request: NextRequest): Promise<Response> {
  try {
    const params = request.nextUrl.searchParams;
    const q = (params.get("q") ?? "").trim();
    const statusValue = params.get("status");
    const reasonValue = params.get("reason");
    const sort = params.get("sort") ?? "created";
    const direction = (params.get("direction") ?? "desc").toLowerCase();
    const page = parsePositiveInteger(params.get("page"), "page", 1, 1_000_000);
    const pageSize = parsePositiveInteger(params.get("pageSize"), "pageSize", 20, 50);

    if (q.length > 100) throw new ApiError(400, "INVALID_FILTER", "Search must be 100 characters or fewer.");
    if (statusValue && !REQUEST_STATUSES.includes(statusValue as RequestStatus)) {
      throw new ApiError(400, "INVALID_FILTER", "Choose a valid status filter.");
    }
    if (reasonValue && !REQUEST_REASONS.includes(reasonValue as RequestReason)) {
      throw new ApiError(400, "INVALID_FILTER", "Choose a valid return reason filter.");
    }
    if (!sortColumns[sort]) throw new ApiError(400, "INVALID_FILTER", "Choose a valid sort field.");
    if (direction !== "asc" && direction !== "desc") throw new ApiError(400, "INVALID_FILTER", "Sort direction must be asc or desc.");

    const conditions = ["r.removed_at IS NULL"];
    const values: unknown[] = [];
    const bind = (value: unknown) => {
      values.push(value);
      return `$${values.length}`;
    };

    if (statusValue) conditions.push(`r.status = ${bind(statusValue)}`);
    if (reasonValue) conditions.push(`r.reason = ${bind(reasonValue)}`);
    if (q) {
      const pattern = `%${q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
      const placeholder = bind(pattern);
      conditions.push(`(
        r.reference ILIKE ${placeholder} ESCAPE chr(92) OR
        r.customer_name ILIKE ${placeholder} ESCAPE chr(92) OR
        r.customer_email ILIKE ${placeholder} ESCAPE chr(92) OR
        r.order_number ILIKE ${placeholder} ESCAPE chr(92) OR
        r.item_name ILIKE ${placeholder} ESCAPE chr(92)
      )`);
    }

    const where = conditions.join(" AND ");
    const countValues = [...values];
    const limit = bind(pageSize);
    const offset = bind((page - 1) * pageSize);
    const [items, countResult, statsResult] = await Promise.all([
      pool.query(
        `SELECT ${columns} FROM return_requests r WHERE ${where}
         ORDER BY ${sortColumns[sort]} ${direction.toUpperCase()}, r.id DESC
         LIMIT ${limit} OFFSET ${offset}`,
        values,
      ),
      pool.query(`SELECT count(*)::int AS total FROM return_requests r WHERE ${where}`, countValues),
      pool.query("SELECT status, count(*)::int AS count FROM return_requests WHERE removed_at IS NULL GROUP BY status"),
    ]);

    const stats = Object.fromEntries(REQUEST_STATUSES.map((entry) => [entry, 0])) as RequestStats;
    for (const row of statsResult.rows as Array<{ status: RequestStatus; count: number }>) stats[row.status] = row.count;
    const total = countResult.rows[0].total as number;

    return Response.json({
      data: items.rows,
      meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      stats,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    rejectUnknownFields(body, ["customerName", "customerEmail", "customerPhone", "orderNumber", "itemName", "quantity", "reason"]);
    const input = parseRequestInput(body);
    const result = await pool.query(
      `INSERT INTO return_requests AS r (
        customer_name, customer_email, customer_phone, order_number, item_name, quantity, reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${columns}`,
      [
        input.customerName,
        input.customerEmail,
        input.customerPhone,
        input.orderNumber,
        input.itemName,
        input.quantity,
        input.reason,
      ],
    );
    return Response.json({ data: result.rows[0] }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

function parsePositiveInteger(value: string | null, field: string, fallback: number, maximum: number): number {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) throw new ApiError(400, "INVALID_FILTER", `${field} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new ApiError(400, "INVALID_FILTER", `${field} must be between 1 and ${maximum}.`);
  }
  return parsed;
}
