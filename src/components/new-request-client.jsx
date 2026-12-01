"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { RequestForm } from "@/components/request-form";

export function NewRequestClient() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createRequest(values) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "The request could not be created.");
      router.push(`/requests/${encodeURIComponent(payload.data.id)}`);
    } catch (createError) {
      setError(createError.message || "The request could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title="New Request" active="new">
      <div className="page-heading flex items-end justify-between gap-6">
        <div>
          <div className="eyebrow heading-eyebrow"><span className="eyebrow-line" /> NEW INTAKE</div>
          <h1>Create a request<span className="heading-period">.</span></h1>
          <p className="page-subtitle">Capture the customer and item details to open a return case.</p>
        </div>
        <Link href="/requests" className="button button-secondary">← Back to desk</Link>
      </div>

      <section className="request-page-card" aria-labelledby="request-form-heading">
        <div className="request-page-card-heading">
          <div><p className="eyebrow">REQUEST INFORMATION</p><h2 id="request-form-heading">Customer and order</h2><p>New requests are created with Open status and a unique reference.</p></div>
          <span className="request-step">01 <i>/</i> 01</span>
        </div>
        <RequestForm busy={busy} error={error} onClose={() => router.push("/requests")} onSubmit={createRequest} submitLabel="Create request" />
      </section>
      <footer className="page-footer"><span><i />RETURNS, HANDLED WITH CARE</span><span>Customer details are stored with this request.</span></footer>
    </AppShell>
  );
}
