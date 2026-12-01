"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { RequestForm } from "@/components/request-form";
import { StatusPill, formatDate } from "@/components/desk-client";
import { REQUEST_RESOLUTIONS } from "@/lib/types";

export function RequestDetailsClient({ id }) {
  const router = useRouter();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [resolution, setResolution] = useState("Refund");
  const [refundAmount, setRefundAmount] = useState("");
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const response = await fetch(`/api/requests/${encodeURIComponent(id)}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error?.message ?? "This request could not be loaded.");
        setDetail(payload.data);
      } catch (error) {
        if (error.name !== "AbortError") setLoadError(error.message || "This request could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [id, refreshKey]);

  async function sendPatch(body) {
    setActionError("");
    setBusy(true);
    try {
      const updated = await api(`/api/requests/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
      setDetail((current) => ({ ...updated, notes: current?.notes ?? [] }));
      setEditOpen(false);
      setApprovalOpen(false);
    } catch (error) {
      setActionError(error.message || "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function addNote(event) {
    event.preventDefault();
    const body = noteText.trim();
    if (!body) return;
    setActionError("");
    setBusy(true);
    try {
      const note = await api(`/api/requests/${encodeURIComponent(id)}/notes`, { method: "POST", body: JSON.stringify({ body }) });
      setDetail((current) => current ? { ...current, notes: [...current.notes, note] } : current);
      setNoteText("");
    } catch (error) {
      setActionError(error.message || "The note could not be added.");
    } finally {
      setBusy(false);
    }
  }

  async function removeRequest() {
    if (!window.confirm(`Remove ${detail.reference} from the request desk?`)) return;
    setActionError("");
    setBusy(true);
    try {
      await api(`/api/requests/${encodeURIComponent(id)}`, { method: "DELETE" });
      router.push("/requests");
      router.refresh();
    } catch (error) {
      setActionError(error.message || "The request could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  async function approve(event) {
    event.preventDefault();
    const body = { status: "Approved", resolution };
    if (resolution === "Refund") body.refundAmount = Number(refundAmount);
    await sendPatch(body);
  }

  if (loading) return <AppShell title="Request Details"><div className="record-state"><span className="spinner" /> Loading request…</div></AppShell>;
  if (loadError || !detail) return <AppShell title="Request Details"><div className="record-state record-state-error" role="alert"><h1>Request unavailable</h1><p>{loadError || "This request could not be found."}</p><div className="record-state-actions"><Link href="/requests" className="button button-secondary">Back to desk</Link><button className="button button-primary" type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div></div></AppShell>;

  const canEdit = detail.status === "Open" || detail.status === "In Review";
  const canRemove = detail.status === "Open" || detail.status === "Rejected";

  return (
    <AppShell title="Request Details" active="desk">
      <div className="page-heading record-page-heading flex items-center justify-between gap-6">
        <div>
          <div className="eyebrow heading-eyebrow"><span className="eyebrow-line" /> REQUEST DETAILS</div>
          <h1>{detail.reference}<span className="heading-period">.</span></h1>
          <p className="page-subtitle">Created {formatDate(detail.createdAt)} · Last updated {formatDate(detail.updatedAt)}</p>
        </div>
        <div className="record-heading-right"><StatusPill status={detail.status} /><Link href="/requests" className="button button-secondary">← Request Desk</Link></div>
      </div>

      {editOpen && <section className="request-page-card inline-edit-card" aria-labelledby="edit-heading">
        <div className="request-page-card-heading"><div><p className="eyebrow">EDIT REQUEST</p><h2 id="edit-heading">Update customer and item details</h2><p>Details can be edited while this request is Open or In Review.</p></div></div>
        <RequestForm key={`${detail.id}-${detail.updatedAt}`} initial={detail} busy={busy} error={actionError} onClose={() => { setEditOpen(false); setActionError(""); }} onSubmit={(values) => void sendPatch(values)} submitLabel="Save changes" />
      </section>}

      <div className="record-grid grid grid-cols-2 items-start gap-4 max-[700px]:grid-cols-1">
        <section className="record-card" aria-labelledby="customer-heading">
          <div className="record-card-heading"><div><p className="eyebrow">CUSTOMER &amp; ORDER</p><h2 id="customer-heading">Request information</h2></div><span className="record-card-symbol" aria-hidden="true">01</span></div>
          <div className="record-fields grid grid-cols-2 gap-x-3 gap-y-4 max-[390px]:grid-cols-1">
            <DetailField label="Customer" value={detail.customerName} />
            <DetailField label="Email" value={detail.customerEmail} href={`mailto:${detail.customerEmail}`} />
            <DetailField label="Phone" value={detail.customerPhone || "Not provided"} href={detail.customerPhone ? `tel:${detail.customerPhone}` : undefined} />
            <DetailField label="Order number" value={detail.orderNumber} />
            <DetailField label="Item" value={detail.itemName} />
            <DetailField label="Quantity" value={String(detail.quantity)} />
            <DetailField label="Return reason" value={detail.reason} />
          </div>
        </section>

        <section className="record-card" aria-labelledby="outcome-heading">
          <div className="record-card-heading"><div><p className="eyebrow">CASE OUTCOME</p><h2 id="outcome-heading">Resolution</h2></div><span className="record-card-symbol" aria-hidden="true">02</span></div>
          {detail.resolution ? <div className="resolution-summary"><span className="resolution-check" aria-hidden="true">✓</span><div><strong>{detail.resolution}</strong><p>{detail.resolution === "Refund" && detail.refundAmount != null ? `₹${Number(detail.refundAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} refund` : detail.resolution === "Replacement" ? "Replacement approved" : "Store credit approved"}</p></div></div> : <p className="muted-copy">No resolution has been recorded yet.</p>}
          <div className="outcome-reference"><span>REFERENCE</span><strong>{detail.reference}</strong></div>
          <div className="outcome-reference"><span>STATUS</span><StatusPill status={detail.status} /></div>
        </section>

        <section className="record-card record-actions-card" aria-labelledby="actions-heading">
          <div className="record-card-heading"><div><p className="eyebrow">AVAILABLE ACTIONS</p><h2 id="actions-heading">Manage request</h2></div></div>
          <p className="muted-copy">Actions are limited by the current request status.</p>
          <div className="record-action-list">
            {canEdit && <button className="button button-secondary" type="button" disabled={busy} onClick={() => { setEditOpen((value) => !value); setActionError(""); }}>{editOpen ? "Close edit form" : "Edit details"}</button>}
            {detail.status === "Open" && <button className="button button-primary" type="button" disabled={busy} onClick={() => void sendPatch({ status: "In Review" })}>Move to In Review</button>}
            {detail.status === "In Review" && <>
              <button className="button button-primary" type="button" disabled={busy} onClick={() => { setApprovalOpen((value) => !value); setActionError(""); }}>{approvalOpen ? "Close approval" : "Approve"}</button>
              <button className="button button-danger" type="button" disabled={busy} onClick={() => void sendPatch({ status: "Rejected" })}>Reject</button>
            </>}
            {detail.status === "Approved" && <button className="button button-primary" type="button" disabled={busy} onClick={() => void sendPatch({ status: "Completed" })}>Mark Completed</button>}
            {canRemove && <button className="button button-danger" type="button" disabled={busy} onClick={() => void removeRequest()}>Remove request</button>}
            {!canEdit && !canRemove && detail.status !== "Approved" && <p className="muted-copy action-final-note">This request is in a final status. You can continue adding notes.</p>}
          </div>
          {approvalOpen && detail.status === "In Review" && <form className="approval-form" onSubmit={approve}>
            <label className="field"><span>Resolution</span><select value={resolution} onChange={(event) => { setResolution(event.target.value); if (event.target.value !== "Refund") setRefundAmount(""); }}>{REQUEST_RESOLUTIONS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
            {resolution === "Refund" && <label className="field"><span>Refund amount <small>INR</small></span><div className="amount-input"><span>₹</span><input aria-label="Refund amount in Indian rupees" inputMode="decimal" type="number" min="0.01" max="99999999.99" step="0.01" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} required placeholder="0.00" /></div></label>}
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm approval"}</button>
          </form>}
          {actionError && <div className="form-error" role="alert">{actionError}</div>}
        </section>

        <section className="record-card notes-card" aria-labelledby="notes-heading">
          <div className="record-card-heading"><div><p className="eyebrow">CASE HISTORY</p><h2 id="notes-heading">Notes <span className="total-pill">{detail.notes?.length ?? 0}</span></h2></div><span className="record-card-symbol" aria-hidden="true">03</span></div>
          <form className="note-composer" onSubmit={addNote}>
            <label className="field"><span>Add a note</span><textarea value={noteText} onChange={(event) => setNoteText(event.target.value)} maxLength={1000} rows={3} placeholder="Record a useful update for the next agent…" /></label>
            <div className="note-composer-footer"><span>{noteText.length}/1,000</span><button className="button button-primary" type="submit" disabled={busy || !noteText.trim()}>{busy ? "Saving…" : "Add Note"}</button></div>
          </form>
          {detail.notes?.length ? <ol className="record-notes">{detail.notes.map((note) => <li key={note.id} className="record-note"><span className="note-marker" aria-hidden="true" /><div className="record-note-content"><div className="record-note-meta"><strong>{note.author || "Support Agent"}</strong><time dateTime={note.createdAt}>{formatDateTime(note.createdAt)}</time></div><p>{note.body}</p></div></li>)}</ol> : <div className="notes-empty">No notes yet. Add the first update above.</div>}
        </section>
      </div>
      <footer className="page-footer"><span><i />RETURNS, HANDLED WITH CARE</span><span>Notes are stored in chronological order.</span></footer>
    </AppShell>
  );
}

function DetailField({ label, value, href }) {
  return <div className="record-field"><span>{label}</span>{href ? <a href={href}>{value}</a> : <strong>{value}</strong>}</div>;
}

function formatDateTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

async function api(url, options) {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message ?? "The action could not be completed.");
  return payload.data;
}
