"use client";

import type { FormEvent } from "react";
import { REQUEST_REASONS, type ReturnRequest } from "@/lib/types";

export type RequestFormValues = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderNumber: string;
  itemName: string;
  quantity: number;
  reason: string;
};

export function RequestForm({
  initial,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  initial?: ReturnRequest | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (values: RequestFormValues) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    onSubmit({
      customerName: String(values.customerName ?? ""),
      customerEmail: String(values.customerEmail ?? ""),
      customerPhone: String(values.customerPhone ?? ""),
      orderNumber: String(values.orderNumber ?? ""),
      itemName: String(values.itemName ?? ""),
      quantity: Number(values.quantity),
      reason: String(values.reason ?? ""),
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="request-modal" role="dialog" aria-modal="true" aria-labelledby="request-form-title">
        <div className="modal-header">
          <div>
            <p className="eyebrow">{initial ? initial.reference : "NEW INTAKE"}</p>
            <h2 id="request-form-title">{initial ? "Edit request details" : "Create a return request"}</h2>
            <p className="modal-intro">{initial ? "Details can be changed until a decision is made." : "Add the customer and item details to start a case."}</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close form" onClick={onClose}><span aria-hidden="true">×</span></button>
        </div>
        <form className="request-form" onSubmit={submit}>
          <div className="form-section-label">CUSTOMER</div>
          <div className="form-grid">
            <label className="field field-wide">
              <span>Customer name</span>
              <input name="customerName" autoComplete="name" required maxLength={120} defaultValue={initial?.customerName ?? ""} placeholder="e.g. Taylor Morgan" />
            </label>
            <label className="field">
              <span>Email address</span>
              <input name="customerEmail" type="email" autoComplete="email" required maxLength={254} defaultValue={initial?.customerEmail ?? ""} placeholder="taylor@example.com" />
            </label>
            <label className="field">
              <span>Phone <small>Optional</small></span>
              <input name="customerPhone" type="tel" autoComplete="tel" maxLength={40} defaultValue={initial?.customerPhone ?? ""} placeholder="+1 555 010 1234" />
            </label>
          </div>
          <div className="form-section-label form-section-spaced">ORDER & ITEM</div>
          <div className="form-grid">
            <label className="field">
              <span>Order number</span>
              <input name="orderNumber" required maxLength={80} defaultValue={initial?.orderNumber ?? ""} placeholder="ORD-008412" />
            </label>
            <label className="field">
              <span>Item name</span>
              <input name="itemName" required maxLength={160} defaultValue={initial?.itemName ?? ""} placeholder="Product or variant" />
            </label>
            <label className="field">
              <span>Quantity</span>
              <input name="quantity" type="number" min={1} max={10000} step={1} required defaultValue={initial?.quantity ?? 1} />
            </label>
            <label className="field">
              <span>Return reason</span>
              <select name="reason" required defaultValue={initial?.reason ?? ""}>
                <option value="" disabled>Select a reason</option>
                {REQUEST_REASONS.map((reason) => <option value={reason} key={reason}>{reason}</option>)}
              </select>
            </label>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-actions">
            <button className="button button-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? "Saving…" : initial ? "Save changes" : "Create request"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
