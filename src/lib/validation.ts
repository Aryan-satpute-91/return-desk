import { ApiError } from "@/lib/api-errors";
import {
  REQUEST_REASONS,
  REQUEST_RESOLUTIONS,
  type RequestReason,
  type RequestResolution,
} from "@/lib/types";

export type RequestInput = {
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  orderNumber: string;
  itemName: string;
  quantity: number;
  reason: RequestReason;
};

function text(value: unknown, field: string, label: string, max: number, required = true): string | null {
  if (value === undefined || value === null || value === "") {
    if (required) throw new ApiError(422, "VALIDATION_ERROR", `${label} is required.`, { [field]: "Required" });
    return null;
  }
  if (typeof value !== "string") {
    throw new ApiError(422, "VALIDATION_ERROR", `${label} must be text.`, { [field]: "Must be text" });
  }
  const clean = value.trim();
  if (!clean && required) {
    throw new ApiError(422, "VALIDATION_ERROR", `${label} is required.`, { [field]: "Required" });
  }
  if (clean.length > max) {
    throw new ApiError(422, "VALIDATION_ERROR", `${label} must be ${max} characters or fewer.`, { [field]: `Maximum ${max} characters` });
  }
  return clean || null;
}

export function parseRequestInput(body: Record<string, unknown>): RequestInput {
  const customerName = text(body.customerName, "customerName", "Customer name", 120)!;
  const customerEmail = text(body.customerEmail, "customerEmail", "Email", 254)!.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Enter a valid email address.", { customerEmail: "Enter a valid email" });
  }

  const customerPhone = text(body.customerPhone, "customerPhone", "Phone number", 40, false);
  const orderNumber = text(body.orderNumber, "orderNumber", "Order number", 80)!.toUpperCase();
  const itemName = text(body.itemName, "itemName", "Item name", 160)!;
  const quantityValue = typeof body.quantity === "string" ? Number(body.quantity) : body.quantity;
  if (typeof quantityValue !== "number" || !Number.isInteger(quantityValue) || quantityValue < 1 || quantityValue > 10000) {
    throw new ApiError(422, "VALIDATION_ERROR", "Quantity must be a whole number between 1 and 10,000.", {
      quantity: "Enter a whole number from 1 to 10,000",
    });
  }

  if (!REQUEST_REASONS.includes(body.reason as RequestReason)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Choose a valid return reason.", { reason: "Choose a listed reason" });
  }

  return {
    customerName,
    customerEmail,
    customerPhone,
    orderNumber,
    itemName,
    quantity: quantityValue,
    reason: body.reason as RequestReason,
  };
}

export function parseResolution(value: unknown): RequestResolution {
  if (!REQUEST_RESOLUTIONS.includes(value as RequestResolution)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Choose a refund, replacement, or store credit resolution.", {
      resolution: "Choose a listed resolution",
    });
  }
  return value as RequestResolution;
}

export function parseRefundAmount(value: unknown): string {
  const stringValue = typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : value;
  if (typeof stringValue !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(stringValue)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Enter a refund amount with up to two decimal places.", {
      refundAmount: "Enter a valid amount",
    });
  }
  if (Number(stringValue) <= 0) {
    throw new ApiError(422, "VALIDATION_ERROR", "A refund amount must be greater than zero.", {
      refundAmount: "Must be greater than zero",
    });
  }
  return Number(stringValue).toFixed(2);
}
