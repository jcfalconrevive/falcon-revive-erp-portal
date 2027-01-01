"use client";

import { useMemo, useState } from "react";

const modules = [
  { id: "dashboard", name: "Dashboard", icon: "▦", group: "Overview" },
  { id: "customers", name: "Customers", icon: "♙", group: "Operations" },
  { id: "vehicles", name: "Vehicles", icon: "▱", group: "Operations" },
  { id: "estimators", name: "Smart Estimator", icon: "⌁", group: "Operations" },
  { id: "quotations", name: "Quotations", icon: "▤", group: "Operations" },
  { id: "jobs", name: "Job Orders", icon: "⚒", group: "Operations" },
  { id: "history", name: "Job History", icon: "◷", group: "Operations" },
  { id: "inventory", name: "Inventory", icon: "▣", group: "Operations" },
  { id: "invoices", name: "Invoices & Payments", icon: "▧", group: "Finance" },
  { id: "expenses", name: "Expenses", icon: "↘", group: "Finance" },
  { id: "accounting", name: "Accounting", icon: "◎", group: "Finance" },
  { id: "staff", name: "Staff Management", icon: "♧", group: "Administration" },
  { id: "reports", name: "Reports & Performance", icon: "▥", group: "Administration" },
  { id: "settings", name: "Settings", icon: "⚙", group: "Administration" }
];

const stats = [
  { label: "Customers", value: "0", note: "Registered customers", icon: "♙" },
  { label: "Active Job Orders", value: "0", note: "Currently in workshop", icon: "⚒" },
  { label: "Pending Quotations", value: "0", note: "Awaiting customer decision", icon: "▤" },
  { label: "Outstanding Balance", value: "AED 0.00", note: "Unpaid invoices", icon: "▧" }
];

export default function Home() {
  const [active, setActive] = useState("dashboard");
  const [search, setSearch] = useState("");
  const activeModule = modules.find((item) => item.id === active) ?? modules[0];
  const filtered = useMemo(
    () => modules.filter((item) => item.name.toLowerCase().includes(search.toLowerCase())),
    [search]
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">FR</div>
          <div><strong>FALCON REVIVE</strong><span>ERP PORTAL</span></div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="nav-search"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a module..." /></div>
        <nav className="navigation">
          {["Overview", "Operations", "Finance", "Administration"].map((group) => {
            const items = filtered.filter((item) => item.group === group);
            if (!items.length) return null;
            return <div className="nav-group" key={group}>
              <div className="nav-heading">{group}</div>
              {items.map((item) => <button key={item.id} className={active === item.id ? "nav-item active" : "nav-item"} onClick={() => setActive(item.id)}>
                <span className="nav-icon">{item.icon}</span><span>{item.name}</span>
              </button>)}
            </div>;
          })}
        </nav>
        <div className="sidebar-bottom"><div className="status-dot" /> Preview workspace <span className="version">v1.0</span></div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Falcon Revive <span>/</span> {activeModule.name}</div>
          <div className="top-actions"><span className="preview-pill">DEMO PREVIEW</span><div className="avatar">FR</div></div>
        </header>
        <div className="page-content">
          <div className="welcome-row">
            <div><div className="eyebrow">WORKSHOP MANAGEMENT SYSTEM</div><h1>{active === "dashboard" ? "Good day, Admin" : activeModule.name}</h1><p>{active === "dashboard" ? "Here’s an overview of your workshop operations." : "Manage and monitor your " + activeModule.name.toLowerCase() + " in one place."}</p></div>
            <div className="date-chip"><span>◷</span> {new Intl.DateTimeFormat("en-AE", { dateStyle: "full" }).format(new Date())}</div>
          </div>

          {active === "dashboard" ? <>
            <div className="section-title"><div><h2>Business Overview</h2><p>Live totals will appear here once records are added.</p></div><span className="neutral-tag">All branches</span></div>
            <div className="stats-grid">{stats.map((stat) => <div className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div><div className="stat-value">{stat.value}</div><div className="stat-note">{stat.note}</div></div>)}</div>
            <div className="dashboard-grid">
              <div className="panel"><div className="panel-head"><div><h3>Workshop Activity</h3><p>Job order status summary</p></div><span className="panel-icon">⚒</span></div><div className="empty-state"><div className="empty-symbol">▤</div><strong>No job orders yet</strong><span>New job orders will be summarized here.</span></div></div>
              <div className="panel"><div className="panel-head"><div><h3>Quick Actions</h3><p>Common tasks and shortcuts</p></div></div><div className="quick-actions">
                <button onClick={() => setActive("customers")}><span>♙</span><div><strong>Add Customer</strong><small>Register a customer profile</small></div><b>→</b></button>
                <button onClick={() => setActive("estimators")}><span>⌁</span><div><strong>New Estimate</strong><small>Prepare a service estimate</small></div><b>→</b></button>
                <button onClick={() => setActive("quotations")}><span>▤</span><div><strong>Create Quotation</strong><small>Prepare a customer quotation</small></div><b>→</b></button>
                <button onClick={() => setActive("jobs")}><span>⚒</span><div><strong>Create Job Order</strong><small>Open a workshop job</small></div><b>→</b></button>
              </div></div>
            </div>
            <div className="panel recent-panel"><div className="panel-head"><div><h3>Recent Transactions</h3><p>Latest invoices, payments and expenses</p></div><button className="text-button" onClick={() => setActive("accounting")}>View accounting →</button></div><div className="table-empty">No transactions recorded.</div></div>
          </> : <div className="module-panel"><div className="module-symbol">{activeModule.icon}</div><h2>{activeModule.name}</h2><p>This module is included in the ERP build plan. Its data-entry screens, validation, and database actions will be added in the next implementation stage.</p><div className="module-checklist"><span>✓ Module navigation ready</span><span>✓ ERP workspace layout ready</span><span>◷ Forms and database workflows pending</span></div><button className="primary-button" onClick={() => setActive("dashboard")}>Return to dashboard</button></div>}
          <footer>© {new Date().getFullYear()} Falcon Revive Auto Denting &amp; Painting LLC <span>Internal ERP workspace</span></footer>
        </div>
      </section>
    </main>
  );
}