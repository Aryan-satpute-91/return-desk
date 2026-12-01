import Link from "next/link";

export function AppShell({ children, title, active = "desk" }) {
  return (
    <div className="workspace-shell min-h-screen">
      <aside className="sidebar fixed inset-y-0 left-0 z-10 flex flex-col">
        <Link href="/requests" className="brand-lockup flex items-center gap-3" aria-label="ReturnDesk home">
          <span className="brand-mark" aria-hidden="true">r</span>
          <span className="brand-type">ReturnDesk<small>RETURNS WORKSPACE</small></span>
        </Link>
        <p className="sidebar-caption">WORKSPACE</p>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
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

      <main className="main-content min-h-screen">
        <header className="topbar flex items-center justify-between">
          <div className="breadcrumb"><Link href="/requests">ReturnDesk</Link><span aria-hidden="true">/</span><strong>{title}</strong></div>
          <div className="topbar-right">
            <span className="live-indicator"><i />DATABASE CONNECTED</span>
            <Link href="/requests/new" className="button button-secondary button-small topbar-new-link">New request</Link>
          </div>
        </header>
        <div className="page-content mx-auto w-full">{children}</div>
      </main>
    </div>
  );
}
