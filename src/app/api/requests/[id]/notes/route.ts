import { ApiError, errorResponse, readJson, rejectUnknownFields } from "@/lib/api-errors";
import { pool } from "@/lib/db";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const client = await pool.connect();
  try {
    const id = parseId((await context.params).id);
    const body = await readJson(request);
    rejectUnknownFields(body, ["body"]);
    if (typeof body.body !== "string") throw new ApiError(422, "VALIDATION_ERROR", "Write a note before saving.", { body: "Required" });
    const noteBody = body.body.trim();
    if (!noteBody || noteBody.length > 1000) {
      throw new ApiError(422, "VALIDATION_ERROR", "Notes must be between 1 and 1,000 characters.", {
        body: "Enter 1 to 1,000 characters",
      });
    }

    await client.query("BEGIN");
    const requestResult = await client.query(
      "SELECT id FROM return_requests WHERE id = $1 AND removed_at IS NULL FOR UPDATE",
      [id],
    );
    if (!requestResult.rows.length) throw new ApiError(404, "REQUEST_NOT_FOUND", "This request was not found or is no longer on the desk.");
    const result = await client.query(
      `INSERT INTO request_notes (request_id, body) VALUES ($1, $2)
       RETURNING id::text AS id, author, body, created_at AS "createdAt"`,
      [id, noteBody],
    );
    await client.query("COMMIT");
    return Response.json({ data: result.rows[0] }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    return errorResponse(error);
  } finally {
    client.release();
  }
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
