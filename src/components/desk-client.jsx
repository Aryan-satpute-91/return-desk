"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { REQUEST_REASONS, REQUEST_STATUSES } from "@/lib/types";

const SORT_FIELDS = [
  ["created", "Date created"],
  ["updated", "Recently updated"],
  ["reference", "Reference"],
  ["customer", "Customer"],
  ["status", "Status"],
];

export function DeskClient() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const [sort, setSort] = useState("created");
  const [direction, setDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 }, stats: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), pageSize: "20", sort, direction });
      if (search) params.set("q", search);
      if (status) params.set("status", status);
      if (reason) params.set("reason", reason);
      try {
        const response = await fetch(`/api/requests?${params.toString()}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error?.message ?? "The request queue could not be loaded.");
        setResult(payload);
      } catch (loadError) {
        if (loadError.name !== "AbortError") setError(loadError.message || "The request queue could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [search, status, reason, sort, direction, page, refreshKey]);

  const stats = result.stats ?? {};
  const resolved = (stats.Rejected ?? 0) + (stats.Completed ?? 0);
  const pageCount = result.meta?.totalPages ?? 0;
  const start = result.meta?.total ? (page - 1) * result.meta.pageSize + 1 : 0;
  const end = Math.min(page * (result.meta?.pageSize ?? 20), result.meta?.total ?? 0);

  return (
    <AppShell title="Request Desk" active="desk">
      <div className="page-heading flex items-end justify-between gap-6">
        <div>
          <div className="eyebrow heading-eyebrow"><span className="eyebrow-line" /> RETURNS OPERATIONS</div>
          <h1>Request Desk<span className="heading-period">.</span></h1>
          <p className="page-subtitle">A clear view of every customer return, from intake to resolution.</p>
        </div>
        <Link href="/requests/new" className="button button-primary new-request-button"><span aria-hidden="true">＋</span> New Request</Link>
      </div>

      <section className="metric-grid grid grid-cols-4 gap-3 max-[700px]:grid-cols-2" aria-label="Request totals">
        <Metric label="Open requests" value={stats.Open ?? 0} icon="◷" tone="peach" detail="Waiting for review" />
        <Metric label="In review" value={stats["In Review"] ?? 0} icon="⌕" tone="blue" detail="Being assessed" />
        <Metric label="Approved" value={stats.Approved ?? 0} icon="✓" tone="green" detail="Ready for completion" />
        <Metric label="Resolved" value={resolved} icon="↗" tone="lilac" detail="Rejected or completed" />
      </section>

      <section className="queue-panel" aria-labelledby="queue-title">
        <div className="queue-heading flex items-center justify-between gap-5">
          <div className="queue-title-wrap">
            <div className="queue-title-line"><h2 id="queue-title">All requests</h2><span className="total-pill">{result.meta?.total ?? 0}</span></div>
            <p>Search by customer, order, item, or reference.</p>
          </div>
          <label className="search-field flex items-center gap-2">
            <span className="sr-only">Search requests</span><span aria-hidden="true">⌕</span>
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search requests…" maxLength={100} />
            {searchInput && <button className="search-clear" type="button" aria-label="Clear search" onClick={() => setSearchInput("")}>×</button>}
          </label>
        </div>
        <div className="filter-row flex flex-wrap items-center gap-2">
          <label className="filter-select"><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{REQUEST_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="filter-select"><span className="sr-only">Filter by reason</span><select value={reason} onChange={(event) => { setReason(event.target.value); setPage(1); }}><option value="">All reasons</option>{REQUEST_REASONS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <span className="filter-spacer" />
          <label className="sort-select"><span>Sort</span><select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>{SORT_FIELDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <button className="sort-direction" type="button" aria-label={`Sort ${direction === "desc" ? "ascending" : "descending"}`} title={`Sort ${direction === "desc" ? "ascending" : "descending"}`} onClick={() => { setDirection(direction === "desc" ? "asc" : "desc"); setPage(1); }}>{direction === "desc" ? "↓" : "↑"}</button>
        </div>

        <div className="request-list" aria-live="polite">
          <div className="request-list-header grid items-center gap-3" aria-hidden="true"><span>REFERENCE</span><span>CUSTOMER</span><span>ITEM</span><span>REASON</span><span>STATUS</span><span>UPDATED</span><span /></div>
          {loading ? <div className="list-loading"><span className="spinner" /> Loading requests…</div> : error ? (
            <div className="load-error" role="alert"><span>{error}</span><button className="text-button" type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div>
          ) : result.data.length === 0 ? (
            <div className="empty-state"><span className="empty-icon" aria-hidden="true">⌕</span><h3>{search || status || reason ? "No matching requests" : "No requests yet"}</h3><p>{search || status || reason ? "Try a different search or clear one of the filters." : "Create a return request to start the desk."}</p>{search || status || reason ? <button className="button button-secondary" type="button" onClick={() => { setSearchInput(""); setSearch(""); setStatus(""); setReason(""); setPage(1); }}>Clear filters</button> : <Link className="button button-primary" href="/requests/new">New request</Link>}</div>
          ) : result.data.map((request) => (
            <Link className="request-row grid items-center gap-3" href={`/requests/${encodeURIComponent(request.id)}`} key={request.id} aria-label={`Open ${request.reference}, ${request.status}`}>
              <span className="request-primary"><strong>{request.reference}</strong><small>{request.orderNumber}</small></span>
              <span className="request-customer"><strong>{request.customerName}</strong><small>{request.customerEmail}</small></span>
              <span className="request-item"><strong>{request.itemName}</strong><small>Qty {request.quantity}</small></span>
              <span className="request-reason">{request.reason}</span>
              <span className="request-status"><StatusPill status={request.status} /></span>
              <span className="request-updated">{formatDate(request.updatedAt)}</span>
              <span className="request-meta"><span className="note-count" title={`${request.noteCount} notes`}>▤ {request.noteCount}</span><span className="row-chevron" aria-hidden="true">›</span></span>
            </Link>
          ))}
        </div>
        {!loading && !error && result.meta?.total > 0 && <div className="pagination flex items-center justify-between gap-3"><span>Showing <strong>{start}–{end}</strong> of <strong>{result.meta.total}</strong></span><div className="pagination-actions flex items-center gap-2"><button className="page-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹ Previous</button><span className="page-number">Page {page} of {Math.max(1, pageCount)}</span><button className="page-button" type="button" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>Next ›</button></div></div>}
      </section>

      <footer className="page-footer"><span><i />RETURNS, HANDLED WITH CARE</span><span>ReturnDesk · Request workflow</span></footer>
    </AppShell>
  );
}

function Metric({ label, value, icon, tone, detail }) {
  return <article className="metric-card"><div className="metric-topline"><span>{label}</span><span className={`metric-icon metric-${tone}`} aria-hidden="true">{icon}</span></div><div className="metric-value">{value}</div><p>{detail}</p></article>;
}

export function StatusPill({ status }) {
  return <span className={`status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`}><i />{status}</span>;
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}
