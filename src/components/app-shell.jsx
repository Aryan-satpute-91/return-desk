import Link from "next/link";

export function AppShell({ children, title, active = "desk" }) {
  return (
    <div className="workspace-shell">
      <aside className="sidebar">
        <Link href="/requests" className="brand-lockup" aria-label="ReturnDesk home">
          <span className="brand-mark">r<span>.</span></span>
          <span className="brand-type">ReturnDesk<small>RETURNS WORKSPACE</small></span>
        </Link>
        <p className="sidebar-caption">WORKSPACE</p>
        <nav aria-label="Main navigation">
          <Link href="/requests" className={`sidebar-link ${active === "desk" ? "sidebar-link-active" : ""}`}>
            <span aria-hidden="true">▦</span> Request Desk
          </Link>
          <Link href="/requests/new" className={`sidebar-link ${active === "new" ? "sidebar-link-active" : ""}`}>
            <span aria-hidden="true">＋</span> New Request
          </Link>
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note-icon" aria-hidden="true">✓</span>
          <div><strong>Every return, in view</strong><p>Track reviews, outcomes, and notes in one place.</p></div>
        </div>
        <div className="sidebar-profile">
          <span className="avatar avatar-dark">RD</span>
          <span className="profile-name"><strong>Support Agent</strong><span>Returns team</span></span>
          <i className="presence-dot" aria-label="Workspace ready" />
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/requests">ReturnDesk</Link><span aria-hidden="true">/</span><strong>{title}</strong></div>
          <div className="topbar-right">
            <span className="live-indicator"><i />DATABASE CONNECTED</span>
            <Link href="/requests/new" className="button button-secondary button-small topbar-new-link">New request</Link>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
