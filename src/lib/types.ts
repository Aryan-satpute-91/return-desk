export const REQUEST_STATUSES = ["Open", "In Review", "Approved", "Rejected", "Completed"] as const;
export const REQUEST_REASONS = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"] as const;
export const REQUEST_RESOLUTIONS = ["Refund", "Replacement", "Store Credit"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type RequestReason = (typeof REQUEST_REASONS)[number];
export type RequestResolution = (typeof REQUEST_RESOLUTIONS)[number];

export type ReturnRequest = {
  id: string;
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  orderNumber: string;
  itemName: string;
  quantity: number;
  reason: RequestReason;
  status: RequestStatus;
  resolution: RequestResolution | null;
  refundAmount: number | null;
  createdAt: string;
  updatedAt: string;
  noteCount: number;
};

export type RequestNote = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
};

export type RequestDetail = ReturnRequest & { notes: RequestNote[] };

export type RequestStats = Record<RequestStatus, number>;
