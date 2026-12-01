"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { RequestForm, type RequestFormValues } from "@/components/request-form";
import {
  REQUEST_REASONS,
  REQUEST_STATUSES,
  REQUEST_RESOLUTIONS,
  type RequestDetail,
  type RequestResolution,
  type RequestStats,
  type ReturnRequest,
} from "@/lib/types";

type RequestList = {
  data: ReturnRequest[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  stats: RequestStats;
};

type ApiPayload<T> = { data: T; meta?: RequestList["meta"]; stats?: RequestStats };
type ApiErrorPayload = { error?: { message?: string } };

const emptyStats: RequestStats = { Open: 0, "In Review": 0, Approved: 0, Rejected: 0, Completed: 0 };

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const payload = await response.json() as ApiPayload<T> & ApiErrorPayload;
  if (!response.ok) throw new Error(payload.error?.message || "The request could not be completed.");
  return payload as T;
}

function statusClass(status: string) {
  return `status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`;
}

function dateLabel(value: string, includeTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
}

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function DeskClient() {
  const [requests, setRequests] = useState<ReturnRequest[]>([]);
  const [stats, setStats] = useState<RequestStats>(emptyStats);
  const [meta, setMeta] = useState<RequestList["meta"]>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");
  const [sort, setSort] = useState("created");
  const [direction, setDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [editRequestOpen, setEditRequestOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [resolution, setResolution] = useState<RequestResolution>("Refund");
  const [refundAmount, setRefundAmount] = useState("");
  const [noteBody, setNoteBody] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: "20", sort, direction });
    if (query) params.set("q", query);
    if (statusFilter) params.set("status", statusFilter);
    if (reasonFilter) params.set("reason", reasonFilter);

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await requestJson<RequestList>(`/api/requests?${params.toString()}`, { signal: controller.signal });
        setRequests(result.data);
        setMeta(result.meta);
        setStats(result.stats);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(errorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [query, statusFilter, reasonFilter, sort, direction, page, reloadKey]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setActionError(null);
      return;
    }
    const controller = new AbortController();
    setDetail(null);
    setDetailLoading(true);
    setActionError(null);
    void requestJson<{ data: RequestDetail }>(`/api/requests/${selectedId}`, { signal: controller.signal })
      .then((result) => setDetail(result.data))
      .catch((error) => {
        if (!controller.signal.aborted) setActionError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selectedId, reloadKey]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function send<T>(url: string, method: string, body?: unknown, successMessage?: string): Promise<T | null> {
    setBusy(true);
    setActionError(null);
    try {
      const result = await requestJson<ApiPayload<T>>(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      setToast({ kind: "success", message: successMessage ?? "Changes saved." });
      setReloadKey((value) => value + 1);
      return result.data;
    } catch (error) {
      const message = errorMessage(error);
      setActionError(message);
      setToast({ kind: "error", message });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function submitRequest(values: RequestFormValues, editing: boolean) {
    if (editing && detail) {
      const updated = await send<ReturnRequest>(`/api/requests/${detail.id}`, "PATCH", values, "Request details updated.");
      if (updated) setEditRequestOpen(false);
      return;
    }
    const created = await send<ReturnRequest>("/api/requests", "POST", values, "Return request created.");
    if (created) {
      setNewRequestOpen(false);
      setSelectedId(created.id);
    }
  }

  async function patchStatus(nextStatus: "In Review" | "Rejected" | "Completed") {
    if (!detail) return;
    const messages = {
      "In Review": "Request moved to review.",
      Rejected: "Request rejected.",
      Completed: "Request completed.",
    };
    await send<ReturnRequest>(`/api/requests/${detail.id}`, "PATCH", { status: nextStatus }, messages[nextStatus]);
  }

  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    const body: Record<string, unknown> = { status: "Approved", resolution };
    if (resolution === "Refund") body.refundAmount = refundAmount;
    const updated = await send<ReturnRequest>(`/api/requests/${detail.id}`, "PATCH", body, "Request approved.");
    if (updated) setDecisionOpen(false);
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !noteBody.trim()) return;
    const note = await send<RequestDetail["notes"][number]>(
      `/api/requests/${detail.id}/notes`,
      "POST",
      { body: noteBody },
      "Note added to this request.",
    );
    if (note) setNoteBody("");
  }

  async function removeRequest() {
    if (!detail) return;
    if (!window.confirm(`Remove ${detail.reference} from the desk? The record will be retained.`)) return;
    const removed = await send<{ removed: boolean }>(`/api/requests/${detail.id}`, "DELETE", undefined, "Request removed from the desk.");
    if (removed) setSelectedId(null);
  }

  function chooseStatus(value: string) {
    setPage(1);
    setStatusFilter(value);
  }

  function chooseReason(value: string) {
    setPage(1);
    setReasonFilter(value);
  }

  return (
    <div className="workspace-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <span className="brand-mark">R<span>.</span></span>
          <span className="brand-type">returndesk<small>SUPPORT WORKSPACE</small></span>
        </div>
        <div className="sidebar-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <div className="sidebar-link sidebar-link-active"><Icon name="inbox" size={18} /><span>Return queue</span><span className="sidebar-count">{Object.values(stats).reduce((sum, value) => sum + value, 0)}</span></div>
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note-icon"><Icon name="check" size={16} /></span>
          <div><strong>Thoughtful returns</strong><p>Every request, handled with care.</p></div>
        </div>
        <div className="sidebar-profile">
          <div className="avatar avatar-dark">S</div>
          <div className="profile-name"><strong>Support team</strong><span>Return specialist</span></div>
          <span className="presence-dot" aria-label="Online" />
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14} /><strong>Returns</strong></div>
          <div className="topbar-right"><span className="live-indicator"><i /> LIVE QUEUE</span><div className="avatar avatar-light">S</div></div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <div className="eyebrow heading-eyebrow">RETURNS WORKSPACE <span className="eyebrow-line" /></div>
              <h1>Return queue<span className="heading-period">.</span></h1>
              <p className="page-subtitle">A clear view of every customer return, from first note to final close.</p>
            </div>
            <button className="button button-primary new-request-button" onClick={() => { setActionError(null); setNewRequestOpen(true); }}>
              <Icon name="plus" size={17} /> New request
            </button>
          </section>

          <section className="metric-grid" aria-label="Request totals">
            <Metric label="Open requests" value={stats.Open} accent="metric-peach" icon="inbox" detail="Waiting to be picked up" />
            <Metric label="In review" value={stats["In Review"]} accent="metric-blue" icon="clock" detail="Being looked into" />
            <Metric label="Approved" value={stats.Approved} accent="metric-green" icon="check" detail="Ready to be fulfilled" />
            <Metric label="Completed" value={stats.Completed} accent="metric-lilac" icon="box" detail="Closed out successfully" />
          </section>

          <section className="queue-panel" aria-labelledby="queue-title">
            <div className="queue-heading">
              <div className="queue-title-wrap">
                <div className="queue-title-line"><h2 id="queue-title">All requests</h2><span className="total-pill">{meta.total}</span></div>
                <p>Search, sort and review requests on the desk.</p>
              </div>
              <label className="search-field">
                <Icon name="search" size={17} />
                <span className="sr-only">Search requests</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, order, item or reference" maxLength={100} />
                {search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}
              </label>
            </div>

            <div className="filter-row">
              <label className="filter-select">
                <Icon name="filter" size={15} /><span className="sr-only">Filter by status</span>
                <select value={statusFilter} onChange={(event) => chooseStatus(event.target.value)}>
                  <option value="">All statuses</option>
                  {REQUEST_STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
                </select>
              </label>
              <label className="filter-select">
                <span className="sr-only">Filter by return reason</span>
                <select value={reasonFilter} onChange={(event) => chooseReason(event.target.value)}>
                  <option value="">All reasons</option>
                  {REQUEST_REASONS.map((reason) => <option value={reason} key={reason}>{reason}</option>)}
                </select>
              </label>
              <span className="filter-spacer" />
              <label className="sort-select">
                <Icon name="sort" size={15} /><span className="sr-only">Sort requests</span>
                <select value={sort} onChange={(event) => { setPage(1); setSort(event.target.value); }}>
                  <option value="created">Date created</option>
                  <option value="updated">Recently updated</option>
                  <option value="reference">Reference</option>
                  <option value="customer">Customer name</option>
                  <option value="status">Status</option>
                </select>
              </label>
              <button className="sort-direction" type="button" onClick={() => { setPage(1); setDirection(direction === "desc" ? "asc" : "desc"); }} aria-label={`Sort ${direction === "desc" ? "ascending" : "descending"}`} title={`Sort ${direction === "desc" ? "ascending" : "descending"}`}>
                {direction === "desc" ? "↓" : "↑"}
              </button>
            </div>

            {loadError && <div className="load-error" role="alert"><span>{loadError}</span><button className="text-button" onClick={() => setReloadKey((value) => value + 1)}>Try again</button></div>}

            <div className="request-list" aria-busy={loading}>
              <div className="request-list-header" aria-hidden="true">
                <span>REQUEST</span><span>CUSTOMER</span><span>ITEM</span><span>REASON</span><span>STATUS</span><span>UPDATED</span><span />
              </div>
              {loading && requests.length === 0 ? (
                <div className="list-loading"><span className="spinner" /> Loading the queue…</div>
              ) : !loading && requests.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Icon name="inbox" size={22} /></div>
                  <h3>{loadError ? "Queue unavailable" : "Nothing here yet"}</h3>
                  <p>{loadError ? "Check the database connection and try again." : query || statusFilter || reasonFilter ? "Try a different search or clear your filters to see more requests." : "When a return comes in, it will show up here."}</p>
                  {!loadError && !query && !statusFilter && !reasonFilter && <button className="button button-secondary" onClick={() => setNewRequestOpen(true)}><Icon name="plus" size={16} /> Create first request</button>}
                </div>
              ) : (
                requests.map((item) => (
                  <button className="request-row" key={item.id} onClick={() => setSelectedId(item.id)}>
                    <span className="request-primary">
                      <strong>{item.reference}</strong>
                      <small>{item.orderNumber}</small>
                    </span>
                    <span className="request-customer"><strong>{item.customerName}</strong><small>{item.customerEmail}</small></span>
                    <span className="request-item"><strong>{item.itemName}</strong><small>{item.quantity} {item.quantity === 1 ? "item" : "items"}</small></span>
                    <span className="request-reason">{item.reason}</span>
                    <span className="request-status"><span className={statusClass(item.status)}><i />{item.status}</span></span>
                    <span className="request-updated">{dateLabel(item.updatedAt)}</span>
                    <span className="request-meta"><span className="note-count" title={`${item.noteCount} notes`}><Icon name="note" size={15} /> {item.noteCount}</span><Icon name="chevron" size={16} className="row-chevron" /></span>
                  </button>
                ))
              )}
            </div>

            {!loadError && meta.total > 0 && (
              <div className="pagination">
                <span>Showing <strong>{(page - 1) * meta.pageSize + 1}–{Math.min(page * meta.pageSize, meta.total)}</strong> of <strong>{meta.total}</strong></span>
                <div className="pagination-actions">
                  <button className="page-button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}><span aria-hidden="true">‹</span> Previous</button>
                  <span className="page-number">{page} / {Math.max(meta.totalPages, 1)}</span>
                  <button className="page-button" disabled={page >= meta.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next <span aria-hidden="true">›</span></button>
                </div>
              </div>
            )}
          </section>
          <footer className="page-footer"><span>RETURN DESK <i /> BUILT FOR THE DETAILS</span><span>Postgres-backed support workspace</span></footer>
        </div>
      </main>

      {selectedId && (
        <>
          <button className="drawer-scrim" aria-label="Close request details" onClick={() => setSelectedId(null)} />
          <aside className="request-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
            <div className="drawer-topbar">
              <div className="drawer-breadcrumb"><span>Return queue</span><Icon name="chevron" size={13} /><strong>{detail?.reference ?? "Request"}</strong></div>
              <button className="icon-button" type="button" aria-label="Close details" onClick={() => setSelectedId(null)}><Icon name="close" size={18} /></button>
            </div>
            {detailLoading || !detail ? (
              <div className="drawer-loading"><span className="spinner" /> Loading request details…</div>
            ) : (
              <div className="drawer-body">
                <div className="drawer-intro">
                  <div className="drawer-title-line"><div><p className="eyebrow">RETURN REQUEST</p><h2 id="drawer-title">{detail.reference}</h2></div><span className={statusClass(detail.status)}><i />{detail.status}</span></div>
                  <p className="drawer-created">Created {dateLabel(detail.createdAt, true)} <span>·</span> Updated {dateLabel(detail.updatedAt, true)}</p>
                </div>

                <div className="drawer-actions">
                  {detail.status === "Open" && <button className="button button-primary drawer-main-action" disabled={busy} onClick={() => void patchStatus("In Review")}>Start review <Icon name="arrow" size={16} /></button>}
                  {detail.status === "In Review" && <>
                    <button className="button button-primary drawer-main-action" disabled={busy} onClick={() => { setDecisionOpen(true); setActionError(null); }}>Approve request <Icon name="arrow" size={16} /></button>
                    <button className="button button-danger" disabled={busy} onClick={() => void patchStatus("Rejected")}>Reject</button>
                  </>}
                  {detail.status === "Approved" && <button className="button button-primary drawer-main-action" disabled={busy} onClick={() => void patchStatus("Completed")}>Mark completed <Icon name="check" size={16} /></button>}
                  {(detail.status === "Open" || detail.status === "Rejected") && <button className="button button-quiet" disabled={busy} onClick={() => void removeRequest()}>Remove from desk</button>}
                </div>

                {detail.status === "Approved" || detail.status === "Completed" ? (
                  <div className="decision-summary"><span className="decision-check"><Icon name="check" size={15} /></span><div><strong>{detail.resolution} approved</strong><span>{detail.refundAmount !== null ? `Refund of ${money(detail.refundAmount)}` : "Customer resolution recorded"}</span></div></div>
                ) : null}

                <section className="detail-section">
                  <div className="section-heading"><h3>Request details</h3>{(detail.status === "Open" || detail.status === "In Review") && <button className="text-button" onClick={() => { setActionError(null); setEditRequestOpen(true); }}>Edit details</button>}</div>
                  <div className="detail-card">
                    <div className="detail-product-icon"><Icon name="box" size={21} /></div>
                    <div className="detail-product"><strong>{detail.itemName}</strong><span>Order {detail.orderNumber} <i /> Qty {detail.quantity}</span></div>
                    <span className="detail-reason-chip">{detail.reason}</span>
                  </div>
                  <div className="detail-grid">
                    <div className="detail-field"><span>CUSTOMER</span><strong>{detail.customerName}</strong></div>
                    <div className="detail-field"><span>EMAIL ADDRESS</span><a href={`mailto:${detail.customerEmail}`}><Icon name="mail" size={14} />{detail.customerEmail}</a></div>
                    <div className="detail-field"><span>ORDER NUMBER</span><strong>{detail.orderNumber}</strong></div>
                    <div className="detail-field"><span>RETURN REASON</span><strong>{detail.reason}</strong></div>
                    {detail.customerPhone && <div className="detail-field"><span>PHONE</span><a href={`tel:${detail.customerPhone}`}><Icon name="phone" size={14} />{detail.customerPhone}</a></div>}
                  </div>
                </section>

                <section className="detail-section notes-section">
                  <div className="section-heading"><h3>Notes <span className="inline-count">{detail.notes.length}</span></h3><span className="append-only-label">APPEND ONLY</span></div>
                  {detail.notes.length ? (
                    <div className="notes-list">
                      {detail.notes.map((note, index) => (
                        <article className="note-entry" key={note.id}>
                          <div className="note-marker"><span>{index === 0 ? "S" : "S"}</span></div>
                          <div className="note-content"><div className="note-author"><strong>{note.author}</strong><time dateTime={note.createdAt}>{dateLabel(note.createdAt, true)}</time></div><p>{note.body}</p></div>
                        </article>
                      ))}
                    </div>
                  ) : <p className="notes-empty">No notes yet. Add a note to keep the next person in the loop.</p>}
                  <form className="add-note-form" onSubmit={addNote}>
                    <label htmlFor="note-body">Add a note</label>
                    <textarea id="note-body" value={noteBody} onChange={(event) => setNoteBody(event.target.value)} maxLength={1000} rows={3} placeholder="Write a note for the team…" />
                    <div className="note-form-footer"><span>{noteBody.length}/1,000</span><button className="button button-secondary button-small" type="submit" disabled={busy || !noteBody.trim()}>Add note <Icon name="arrow" size={14} /></button></div>
                  </form>
                </section>

                <div className="drawer-footnote"><Icon name="clock" size={15} /> Notes stay with this request and can’t be edited or removed.</div>
                {actionError && <div className="inline-error" role="alert">{actionError}</div>}
              </div>
            )}
          </aside>
        </>
      )}

      {newRequestOpen && <RequestForm busy={busy} error={actionError} onClose={() => setNewRequestOpen(false)} onSubmit={(values) => void submitRequest(values, false)} />}
      {editRequestOpen && detail && <RequestForm initial={detail} busy={busy} error={actionError} onClose={() => setEditRequestOpen(false)} onSubmit={(values) => void submitRequest(values, true)} />}

      {decisionOpen && detail && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDecisionOpen(false)}>
          <section className="decision-modal" role="dialog" aria-modal="true" aria-labelledby="decision-title">
            <div className="modal-header">
              <div><p className="eyebrow">FINAL DECISION</p><h2 id="decision-title">Approve {detail.reference}</h2><p className="modal-intro">Choose how the customer will be made whole.</p></div>
              <button className="icon-button" type="button" aria-label="Close decision" onClick={() => setDecisionOpen(false)}><Icon name="close" size={18} /></button>
            </div>
            <form onSubmit={approve}>
              <label className="field decision-field"><span>Resolution</span><select value={resolution} onChange={(event) => setResolution(event.target.value as RequestResolution)}>{REQUEST_RESOLUTIONS.map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
              {resolution === "Refund" && <label className="field decision-field"><span>Refund amount <small>INR</small></span><div className="amount-input"><span>₹</span><input aria-label="Refund amount in Indian rupees" inputMode="decimal" type="number" min="0.01" max="99999999.99" step="0.01" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} required placeholder="0.00" /></div></label>}
              {actionError && <div className="form-error" role="alert">{actionError}</div>}
              <div className="form-actions"><button className="button button-secondary" type="button" onClick={() => setDecisionOpen(false)} disabled={busy}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Approve request"}</button></div>
            </form>
          </section>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"}><span className="toast-dot" />{toast.message}<button type="button" className="toast-close" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button></div>}
    </div>
  );
}

function Metric({ label, value, accent, icon, detail }: { label: string; value: number; accent: string; icon: "inbox" | "clock" | "check" | "box"; detail: string }) {
  return (
    <article className="metric-card">
      <div className="metric-topline"><span>{label}</span><span className={`metric-icon ${accent}`}><Icon name={icon} size={17} /></span></div>
      <div className="metric-value">{value.toLocaleString("en-IN")}</div>
      <p>{detail}</p>
    </article>
  );
}
