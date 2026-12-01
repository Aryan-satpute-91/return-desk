"use client";

import { REQUEST_REASONS } from "@/lib/types";

export function RequestForm({ initial, busy, error, onClose, onSubmit, submitLabel }) {
  function submit(event) {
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
    <form className="request-form" onSubmit={submit}>
      <div className="form-section-label">CUSTOMER</div>
      <div className="form-grid grid grid-cols-2 gap-3">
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
          <input name="customerPhone" type="tel" autoComplete="tel" maxLength={40} defaultValue={initial?.customerPhone ?? ""} placeholder="+91 98765 43210" />
        </label>
      </div>

      <div className="form-section-label form-section-spaced">ORDER &amp; ITEM</div>
      <div className="form-grid grid grid-cols-2 gap-3">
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
          <input name="quantity" type="number" min="1" max="10000" step="1" required defaultValue={initial?.quantity ?? 1} />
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
      <div className="form-actions flex justify-end gap-2">
        {onClose && <button className="button button-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>}
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel ?? (initial ? "Save changes" : "Create request")}</button>
      </div>
    </form>
  );
}
