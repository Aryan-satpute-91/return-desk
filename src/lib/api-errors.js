export class ApiError extends Error {
  status;
  code;
  details;
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.name = "ApiError";
  }
}
export function errorResponse(error) {
  if (error instanceof ApiError) {
    return Response.json({ error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } }, { status: error.status });
  }
  const databaseError = error;
  if (databaseError?.code === "23505" && databaseError.constraint === "return_requests_one_live_order_item_idx") {
    return Response.json({
      error: {
        code: "LIVE_REQUEST_EXISTS",
        message: "An active request already exists for this order and item. Close it before creating another.",
      },
    }, { status: 409 });
  }
  if (databaseError?.code === "23514") {
    return Response.json({ error: { code: "REQUEST_RULE_VIOLATION", message: "This change does not meet the request rules." } }, { status: 409 });
  }
  console.error("Unhandled ReturnDesk API error:", error);
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "The request could not be completed. Please try again." } }, { status: 500 });
}
export async function readJson(request) {
  try {
    const value = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new ApiError(400, "INVALID_BODY", "Send a JSON object with this request.");
    }
    return value;
  }
  catch (error) {
    if (error instanceof ApiError)
      throw error;
    throw new ApiError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
}
export function rejectUnknownFields(body, allowed) {
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) {
    throw new ApiError(400, "UNKNOWN_FIELD", `Unexpected field: ${unknown[0]}.`, { [unknown[0]]: "Not accepted" });
  }
}
