"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { RequestForm } from "@/components/request-form";
import { REQUEST_REASONS, REQUEST_STATUSES, REQUEST_RESOLUTIONS, } from "@/lib/types";
const emptyStats = { Open: 0, "In Review": 0, Approved: 0, Rejected: 0, Completed: 0 };
async function requestJson(url, init) {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const payload = await response.json();
  if (!response.ok)
    throw new Error(payload.error?.message || "The request could not be completed.");
  return payload;
}
function statusClass(status) {
  return `status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`;
}
function dateLabel(value, includeTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    return "—";
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
}
function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}
function errorMessage(error) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
export function DeskClient() {
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(emptyStats);
  const [meta, setMeta] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");
  const [sort, setSort] = useState("created");
  const [direction, setDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [editRequestOpen, setEditRequestOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [resolution, setResolution] = useState("Refund");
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
    if (query)
      params.set("q", query);
    if (statusFilter)
      params.set("status", statusFilter);
    if (reasonFilter)
      params.set("reason", reasonFilter);
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await requestJson(`/api/requests?${params.toString()}`, { signal: controller.signal });
        setRequests(result.data);
        setMeta(result.meta);
        setStats(result.stats);
      }
      catch (error) {
        if (!controller.signal.aborted)
          setLoadError(errorMessage(error));
      }
      finally {
        if (!controller.signal.aborted)
          setLoading(false);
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
    void requestJson(`/api/requests/${selectedId}`, { signal: controller.signal })
      .then((result) => setDetail(result.data))
      .catch((error) => {
        if (!controller.signal.aborted)
          setActionError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted)
          setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selectedId, reloadKey]);
  useEffect(() => {
    if (!toast)
      return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);
  async function send(url, method, body, successMessage) {
    setBusy(true);
    setActionError(null);
    try {
      const result = await requestJson(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      setToast({ kind: "success", message: successMessage ?? "Changes saved." });
      setReloadKey((value) => value + 1);
      return result.data;
    }
    catch (error) {
      const message = errorMessage(error);
      setActionError(message);
      setToast({ kind: "error", message });
      return null;
    }
    finally {
      setBusy(false);
    }
  }
  async function submitRequest(values, editing) {
    if (editing && detail) {
      const updated = await send(`/api/requests/${detail.id}`, "PATCH", values, "Request details updated.");
      if (updated)
        setEditRequestOpen(false);
      return;
    }
    const created = await send("/api/requests", "POST", values, "Return request created.");
    if (created) {
      setNewRequestOpen(false);
      setSelectedId(created.id);
    }
  }
  async function patchStatus(nextStatus) {
    if (!detail)
      return;
    const messages = {
      "In Review": "Request moved to review.",
      Rejected: "Request rejected.",
      Completed: "Request completed.",
    };
    await send(`/api/requests/${detail.id}`, "PATCH", { status: nextStatus }, messages[nextStatus]);
  }
  async function approve(event) {
    event.preventDefault();
    if (!detail)
      return;
    const body = { status: "Approved", resolution };
    if (resolution === "Refund")
      body.refundAmount = refundAmount;
    const updated = await send(`/api/requests/${detail.id}`, "PATCH", body, "Request approved.");
    if (updated)
      setDecisionOpen(false);
  }
  async function addNote(event) {
    event.preventDefault();
    if (!detail || !noteBody.trim())
      return;
    const note = await send(`/api/requests/${detail.id}/notes`, "POST", { body: noteBody }, "Note added to this request.");
    if (note)
      setNoteBody("");
  }
  async function removeRequest() {
    if (!detail)
      return;
    if (!window.confirm(`Remove ${detail.reference} from the desk? The record will be retained.`))
      return;
    const removed = await send(`/api/requests/${detail.id}`, "DELETE", undefined, "Request removed from the desk.");
    if (removed)
      setSelectedId(null);
  }
  function chooseStatus(value) {
    setPage(1);
    setStatusFilter(value);
  }
  function chooseReason(value) {
    setPage(1);
    setReasonFilter(value);
  }
  return (_jsxs("div", { className: "workspace-shell", children: [_jsxs("aside", { className: "sidebar", children: [_jsxs("div", { className: "brand-lockup", children: [_jsxs("span", { className: "brand-mark", children: ["R", _jsx("span", { children: "." })] }), _jsxs("span", { className: "brand-type", children: ["returndesk", _jsx("small", { children: "SUPPORT WORKSPACE" })] })] }), _jsx("div", { className: "sidebar-caption", children: "WORKSPACE" }), _jsx("nav", { "aria-label": "Main navigation", children: _jsxs("div", { className: "sidebar-link sidebar-link-active", children: [_jsx(Icon, { name: "inbox", size: 18 }), _jsx("span", { children: "Return queue" }), _jsx("span", { className: "sidebar-count", children: Object.values(stats).reduce((sum, value) => sum + value, 0) })] }) }), _jsxs("div", { className: "sidebar-note", children: [_jsx("span", { className: "sidebar-note-icon", children: _jsx(Icon, { name: "check", size: 16 }) }), _jsxs("div", { children: [_jsx("strong", { children: "Thoughtful returns" }), _jsx("p", { children: "Every request, handled with care." })] })] }), _jsxs("div", { className: "sidebar-profile", children: [_jsx("div", { className: "avatar avatar-dark", children: "S" }), _jsxs("div", { className: "profile-name", children: [_jsx("strong", { children: "Support team" }), _jsx("span", { children: "Return specialist" })] }), _jsx("span", { className: "presence-dot", "aria-label": "Online" })] })] }), _jsxs("main", { className: "main-content", children: [_jsxs("header", { className: "topbar", children: [_jsxs("div", { className: "breadcrumb", children: [_jsx("span", { children: "Workspace" }), _jsx(Icon, { name: "chevron", size: 14 }), _jsx("strong", { children: "Returns" })] }), _jsxs("div", { className: "topbar-right", children: [_jsxs("span", { className: "live-indicator", children: [_jsx("i", {}), " LIVE QUEUE"] }), _jsx("div", { className: "avatar avatar-light", children: "S" })] })] }), _jsxs("div", { className: "page-content", children: [_jsxs("section", { className: "page-heading", children: [_jsxs("div", { children: [_jsxs("div", { className: "eyebrow heading-eyebrow", children: ["RETURNS WORKSPACE ", _jsx("span", { className: "eyebrow-line" })] }), _jsxs("h1", { children: ["Return queue", _jsx("span", { className: "heading-period", children: "." })] }), _jsx("p", { className: "page-subtitle", children: "A clear view of every customer return, from first note to final close." })] }), _jsxs("button", { className: "button button-primary new-request-button", onClick: () => { setActionError(null); setNewRequestOpen(true); }, children: [_jsx(Icon, { name: "plus", size: 17 }), " New request"] })] }), _jsxs("section", { className: "metric-grid", "aria-label": "Request totals", children: [_jsx(Metric, { label: "Open requests", value: stats.Open, accent: "metric-peach", icon: "inbox", detail: "Waiting to be picked up" }), _jsx(Metric, { label: "In review", value: stats["In Review"], accent: "metric-blue", icon: "clock", detail: "Being looked into" }), _jsx(Metric, { label: "Approved", value: stats.Approved, accent: "metric-green", icon: "check", detail: "Ready to be fulfilled" }), _jsx(Metric, { label: "Completed", value: stats.Completed, accent: "metric-lilac", icon: "box", detail: "Closed out successfully" })] }), _jsxs("section", { className: "queue-panel", "aria-labelledby": "queue-title", children: [_jsxs("div", { className: "queue-heading", children: [_jsxs("div", { className: "queue-title-wrap", children: [_jsxs("div", { className: "queue-title-line", children: [_jsx("h2", { id: "queue-title", children: "All requests" }), _jsx("span", { className: "total-pill", children: meta.total })] }), _jsx("p", { children: "Search, sort and review requests on the desk." })] }), _jsxs("label", { className: "search-field", children: [_jsx(Icon, { name: "search", size: 17 }), _jsx("span", { className: "sr-only", children: "Search requests" }), _jsx("input", { value: search, onChange: (event) => setSearch(event.target.value), placeholder: "Search name, order, item or reference", maxLength: 100 }), search && _jsx("button", { type: "button", className: "search-clear", "aria-label": "Clear search", onClick: () => setSearch(""), children: "\u00D7" })] })] }), _jsxs("div", { className: "filter-row", children: [_jsxs("label", { className: "filter-select", children: [_jsx(Icon, { name: "filter", size: 15 }), _jsx("span", { className: "sr-only", children: "Filter by status" }), _jsxs("select", { value: statusFilter, onChange: (event) => chooseStatus(event.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), REQUEST_STATUSES.map((status) => _jsx("option", { value: status, children: status }, status))] })] }), _jsxs("label", { className: "filter-select", children: [_jsx("span", { className: "sr-only", children: "Filter by return reason" }), _jsxs("select", { value: reasonFilter, onChange: (event) => chooseReason(event.target.value), children: [_jsx("option", { value: "", children: "All reasons" }), REQUEST_REASONS.map((reason) => _jsx("option", { value: reason, children: reason }, reason))] })] }), _jsx("span", { className: "filter-spacer" }), _jsxs("label", { className: "sort-select", children: [_jsx(Icon, { name: "sort", size: 15 }), _jsx("span", { className: "sr-only", children: "Sort requests" }), _jsxs("select", { value: sort, onChange: (event) => { setPage(1); setSort(event.target.value); }, children: [_jsx("option", { value: "created", children: "Date created" }), _jsx("option", { value: "updated", children: "Recently updated" }), _jsx("option", { value: "reference", children: "Reference" }), _jsx("option", { value: "customer", children: "Customer name" }), _jsx("option", { value: "status", children: "Status" })] })] }), _jsx("button", { className: "sort-direction", type: "button", onClick: () => { setPage(1); setDirection(direction === "desc" ? "asc" : "desc"); }, "aria-label": `Sort ${direction === "desc" ? "ascending" : "descending"}`, title: `Sort ${direction === "desc" ? "ascending" : "descending"}`, children: direction === "desc" ? "↓" : "↑" })] }), loadError && _jsxs("div", { className: "load-error", role: "alert", children: [_jsx("span", { children: loadError }), _jsx("button", { className: "text-button", onClick: () => setReloadKey((value) => value + 1), children: "Try again" })] }), _jsxs("div", { className: "request-list", "aria-busy": loading, children: [_jsxs("div", { className: "request-list-header", "aria-hidden": "true", children: [_jsx("span", { children: "REQUEST" }), _jsx("span", { children: "CUSTOMER" }), _jsx("span", { children: "ITEM" }), _jsx("span", { children: "REASON" }), _jsx("span", { children: "STATUS" }), _jsx("span", { children: "UPDATED" }), _jsx("span", {})] }), loading && requests.length === 0 ? (_jsxs("div", { className: "list-loading", children: [_jsx("span", { className: "spinner" }), " Loading the queue\u2026"] })) : !loading && requests.length === 0 ? (_jsxs("div", { className: "empty-state", children: [_jsx("div", { className: "empty-icon", children: _jsx(Icon, { name: "inbox", size: 22 }) }), _jsx("h3", { children: loadError ? "Queue unavailable" : "Nothing here yet" }), _jsx("p", { children: loadError ? "Check the database connection and try again." : query || statusFilter || reasonFilter ? "Try a different search or clear your filters to see more requests." : "When a return comes in, it will show up here." }), !loadError && !query && !statusFilter && !reasonFilter && _jsxs("button", { className: "button button-secondary", onClick: () => setNewRequestOpen(true), children: [_jsx(Icon, { name: "plus", size: 16 }), " Create first request"] })] })) : (requests.map((item) => (_jsxs("button", { className: "request-row", onClick: () => setSelectedId(item.id), children: [_jsxs("span", { className: "request-primary", children: [_jsx("strong", { children: item.reference }), _jsx("small", { children: item.orderNumber })] }), _jsxs("span", { className: "request-customer", children: [_jsx("strong", { children: item.customerName }), _jsx("small", { children: item.customerEmail })] }), _jsxs("span", { className: "request-item", children: [_jsx("strong", { children: item.itemName }), _jsxs("small", { children: [item.quantity, " ", item.quantity === 1 ? "item" : "items"] })] }), _jsx("span", { className: "request-reason", children: item.reason }), _jsx("span", { className: "request-status", children: _jsxs("span", { className: statusClass(item.status), children: [_jsx("i", {}), item.status] }) }), _jsx("span", { className: "request-updated", children: dateLabel(item.updatedAt) }), _jsxs("span", { className: "request-meta", children: [_jsxs("span", { className: "note-count", title: `${item.noteCount} notes`, children: [_jsx(Icon, { name: "note", size: 15 }), " ", item.noteCount] }), _jsx(Icon, { name: "chevron", size: 16, className: "row-chevron" })] })] }, item.id))))] }), !loadError && meta.total > 0 && (_jsxs("div", { className: "pagination", children: [_jsxs("span", { children: ["Showing ", _jsxs("strong", { children: [(page - 1) * meta.pageSize + 1, "\u2013", Math.min(page * meta.pageSize, meta.total)] }), " of ", _jsx("strong", { children: meta.total })] }), _jsxs("div", { className: "pagination-actions", children: [_jsxs("button", { className: "page-button", disabled: page <= 1 || loading, onClick: () => setPage((value) => Math.max(1, value - 1)), children: [_jsx("span", { "aria-hidden": "true", children: "\u2039" }), " Previous"] }), _jsxs("span", { className: "page-number", children: [page, " / ", Math.max(meta.totalPages, 1)] }), _jsxs("button", { className: "page-button", disabled: page >= meta.totalPages || loading, onClick: () => setPage((value) => value + 1), children: ["Next ", _jsx("span", { "aria-hidden": "true", children: "\u203A" })] })] })] }))] }), _jsxs("footer", { className: "page-footer", children: [_jsxs("span", { children: ["RETURN DESK ", _jsx("i", {}), " BUILT FOR THE DETAILS"] }), _jsx("span", { children: "Postgres-backed support workspace" })] })] })] }), selectedId && (_jsxs(_Fragment, { children: [_jsx("button", { className: "drawer-scrim", "aria-label": "Close request details", onClick: () => setSelectedId(null) }), _jsxs("aside", { className: "request-drawer", role: "dialog", "aria-modal": "true", "aria-labelledby": "drawer-title", children: [_jsxs("div", { className: "drawer-topbar", children: [_jsxs("div", { className: "drawer-breadcrumb", children: [_jsx("span", { children: "Return queue" }), _jsx(Icon, { name: "chevron", size: 13 }), _jsx("strong", { children: detail?.reference ?? "Request" })] }), _jsx("button", { className: "icon-button", type: "button", "aria-label": "Close details", onClick: () => setSelectedId(null), children: _jsx(Icon, { name: "close", size: 18 }) })] }), detailLoading || !detail ? (_jsxs("div", { className: "drawer-loading", children: [_jsx("span", { className: "spinner" }), " Loading request details\u2026"] })) : (_jsxs("div", { className: "drawer-body", children: [_jsxs("div", { className: "drawer-intro", children: [_jsxs("div", { className: "drawer-title-line", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "RETURN REQUEST" }), _jsx("h2", { id: "drawer-title", children: detail.reference })] }), _jsxs("span", { className: statusClass(detail.status), children: [_jsx("i", {}), detail.status] })] }), _jsxs("p", { className: "drawer-created", children: ["Created ", dateLabel(detail.createdAt, true), " ", _jsx("span", { children: "\u00B7" }), " Updated ", dateLabel(detail.updatedAt, true)] })] }), _jsxs("div", { className: "drawer-actions", children: [detail.status === "Open" && _jsxs("button", { className: "button button-primary drawer-main-action", disabled: busy, onClick: () => void patchStatus("In Review"), children: ["Start review ", _jsx(Icon, { name: "arrow", size: 16 })] }), detail.status === "In Review" && _jsxs(_Fragment, { children: [_jsxs("button", { className: "button button-primary drawer-main-action", disabled: busy, onClick: () => { setDecisionOpen(true); setActionError(null); }, children: ["Approve request ", _jsx(Icon, { name: "arrow", size: 16 })] }), _jsx("button", { className: "button button-danger", disabled: busy, onClick: () => void patchStatus("Rejected"), children: "Reject" })] }), detail.status === "Approved" && _jsxs("button", { className: "button button-primary drawer-main-action", disabled: busy, onClick: () => void patchStatus("Completed"), children: ["Mark completed ", _jsx(Icon, { name: "check", size: 16 })] }), (detail.status === "Open" || detail.status === "Rejected") && _jsx("button", { className: "button button-quiet", disabled: busy, onClick: () => void removeRequest(), children: "Remove from desk" })] }), detail.status === "Approved" || detail.status === "Completed" ? (_jsxs("div", { className: "decision-summary", children: [_jsx("span", { className: "decision-check", children: _jsx(Icon, { name: "check", size: 15 }) }), _jsxs("div", { children: [_jsxs("strong", { children: [detail.resolution, " approved"] }), _jsx("span", { children: detail.refundAmount !== null ? `Refund of ${money(detail.refundAmount)}` : "Customer resolution recorded" })] })] })) : null, _jsxs("section", { className: "detail-section", children: [_jsxs("div", { className: "section-heading", children: [_jsx("h3", { children: "Request details" }), (detail.status === "Open" || detail.status === "In Review") && _jsx("button", { className: "text-button", onClick: () => { setActionError(null); setEditRequestOpen(true); }, children: "Edit details" })] }), _jsxs("div", { className: "detail-card", children: [_jsx("div", { className: "detail-product-icon", children: _jsx(Icon, { name: "box", size: 21 }) }), _jsxs("div", { className: "detail-product", children: [_jsx("strong", { children: detail.itemName }), _jsxs("span", { children: ["Order ", detail.orderNumber, " ", _jsx("i", {}), " Qty ", detail.quantity] })] }), _jsx("span", { className: "detail-reason-chip", children: detail.reason })] }), _jsxs("div", { className: "detail-grid", children: [_jsxs("div", { className: "detail-field", children: [_jsx("span", { children: "CUSTOMER" }), _jsx("strong", { children: detail.customerName })] }), _jsxs("div", { className: "detail-field", children: [_jsx("span", { children: "EMAIL ADDRESS" }), _jsxs("a", { href: `mailto:${detail.customerEmail}`, children: [_jsx(Icon, { name: "mail", size: 14 }), detail.customerEmail] })] }), _jsxs("div", { className: "detail-field", children: [_jsx("span", { children: "ORDER NUMBER" }), _jsx("strong", { children: detail.orderNumber })] }), _jsxs("div", { className: "detail-field", children: [_jsx("span", { children: "RETURN REASON" }), _jsx("strong", { children: detail.reason })] }), detail.customerPhone && _jsxs("div", { className: "detail-field", children: [_jsx("span", { children: "PHONE" }), _jsxs("a", { href: `tel:${detail.customerPhone}`, children: [_jsx(Icon, { name: "phone", size: 14 }), detail.customerPhone] })] })] })] }), _jsxs("section", { className: "detail-section notes-section", children: [_jsxs("div", { className: "section-heading", children: [_jsxs("h3", { children: ["Notes ", _jsx("span", { className: "inline-count", children: detail.notes.length })] }), _jsx("span", { className: "append-only-label", children: "APPEND ONLY" })] }), detail.notes.length ? (_jsx("div", { className: "notes-list", children: detail.notes.map((note, index) => (_jsxs("article", { className: "note-entry", children: [_jsx("div", { className: "note-marker", children: _jsx("span", { children: index === 0 ? "S" : "S" }) }), _jsxs("div", { className: "note-content", children: [_jsxs("div", { className: "note-author", children: [_jsx("strong", { children: note.author }), _jsx("time", { dateTime: note.createdAt, children: dateLabel(note.createdAt, true) })] }), _jsx("p", { children: note.body })] })] }, note.id))) })) : _jsx("p", { className: "notes-empty", children: "No notes yet. Add a note to keep the next person in the loop." }), _jsxs("form", { className: "add-note-form", onSubmit: addNote, children: [_jsx("label", { htmlFor: "note-body", children: "Add a note" }), _jsx("textarea", { id: "note-body", value: noteBody, onChange: (event) => setNoteBody(event.target.value), maxLength: 1000, rows: 3, placeholder: "Write a note for the team\u2026" }), _jsxs("div", { className: "note-form-footer", children: [_jsxs("span", { children: [noteBody.length, "/1,000"] }), _jsxs("button", { className: "button button-secondary button-small", type: "submit", disabled: busy || !noteBody.trim(), children: ["Add note ", _jsx(Icon, { name: "arrow", size: 14 })] })] })] })] }), _jsxs("div", { className: "drawer-footnote", children: [_jsx(Icon, { name: "clock", size: 15 }), " Notes stay with this request and can\u2019t be edited or removed."] }), actionError && _jsx("div", { className: "inline-error", role: "alert", children: actionError })] }))] })] })), newRequestOpen && _jsx(RequestForm, { busy: busy, error: actionError, onClose: () => setNewRequestOpen(false), onSubmit: (values) => void submitRequest(values, false) }), editRequestOpen && detail && _jsx(RequestForm, { initial: detail, busy: busy, error: actionError, onClose: () => setEditRequestOpen(false), onSubmit: (values) => void submitRequest(values, true) }), decisionOpen && detail && (_jsx("div", { className: "modal-backdrop", onMouseDown: (event) => event.target === event.currentTarget && setDecisionOpen(false), children: _jsxs("section", { className: "decision-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "decision-title", children: [_jsxs("div", { className: "modal-header", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "FINAL DECISION" }), _jsxs("h2", { id: "decision-title", children: ["Approve ", detail.reference] }), _jsx("p", { className: "modal-intro", children: "Choose how the customer will be made whole." })] }), _jsx("button", { className: "icon-button", type: "button", "aria-label": "Close decision", onClick: () => setDecisionOpen(false), children: _jsx(Icon, { name: "close", size: 18 }) })] }), _jsxs("form", { onSubmit: approve, children: [_jsxs("label", { className: "field decision-field", children: [_jsx("span", { children: "Resolution" }), _jsx("select", { value: resolution, onChange: (event) => setResolution(event.target.value), children: REQUEST_RESOLUTIONS.map((value) => _jsx("option", { value: value, children: value }, value)) })] }), resolution === "Refund" && _jsxs("label", { className: "field decision-field", children: [_jsxs("span", { children: ["Refund amount ", _jsx("small", { children: "INR" })] }), _jsxs("div", { className: "amount-input", children: [_jsx("span", { children: "\u20B9" }), _jsx("input", { "aria-label": "Refund amount in Indian rupees", inputMode: "decimal", type: "number", min: "0.01", max: "99999999.99", step: "0.01", value: refundAmount, onChange: (event) => setRefundAmount(event.target.value), required: true, placeholder: "0.00" })] })] }), actionError && _jsx("div", { className: "form-error", role: "alert", children: actionError }), _jsxs("div", { className: "form-actions", children: [_jsx("button", { className: "button button-secondary", type: "button", onClick: () => setDecisionOpen(false), disabled: busy, children: "Cancel" }), _jsx("button", { className: "button button-primary", type: "submit", disabled: busy, children: busy ? "Saving…" : "Approve request" })] })] })] }) })), toast && _jsxs("div", { className: `toast toast-${toast.kind}`, role: toast.kind === "error" ? "alert" : "status", children: [_jsx("span", { className: "toast-dot" }), toast.message, _jsx("button", { type: "button", className: "toast-close", "aria-label": "Dismiss notification", onClick: () => setToast(null), children: "\u00D7" })] })] }));
}
function Metric({ label, value, accent, icon, detail }) {
  return (_jsxs("article", { className: "metric-card", children: [_jsxs("div", { className: "metric-topline", children: [_jsx("span", { children: label }), _jsx("span", { className: `metric-icon ${accent}`, children: _jsx(Icon, { name: icon, size: 17 }) })] }), _jsx("div", { className: "metric-value", children: value.toLocaleString("en-IN") }), _jsx("p", { children: detail })] }));
}
