import React, { useState, useEffect, useCallback } from "react";

/**
 * Dashboard.jsx - Ultra-Premium Full-Width Responsive Cyber Edition
 */

const API_BASE = "http://localhost:8000";

const PIPELINE_STAGES = [
  { key: "classification", label: "Classify", agent: "Classification Agent" },
  { key: "fraud", label: "Fraud Check", agent: "Fraud Agent" },
  { key: "routing", label: "Route", agent: "Routing Agent" },
  { key: "communication", label: "Notify", agent: "Communication Agent" },
];

const DECISION_STYLES = {
  "Approve Refund": { bg: "rgba(6, 182, 212, 0.08)", text: "#67e8f9", border: "rgba(6, 182, 212, 0.4)", shadow: "rgba(6, 182, 212, 0.2)" },
  "Approve Replacement": { bg: "rgba(16, 185, 129, 0.08)", text: "#6ee7b7", border: "rgba(16, 185, 129, 0.4)", shadow: "rgba(16, 185, 129, 0.2)" },
  "Route to Manual Review": { bg: "rgba(245, 158, 11, 0.08)", text: "#fde047", border: "rgba(245, 158, 11, 0.4)", shadow: "rgba(245, 158, 11, 0.2)" },
};

function StatusPill({ children, customStyles = {} }) {
  return (
    <span
      className="status-pill"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        borderRadius: "6px",
        border: "1px solid rgba(255,255,255,0.08)",
        padding: "6px 14px",
        fontSize: "11px",
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        backgroundColor: "rgba(255,255,255,0.03)",
        color: "#cbd5e1",
        boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
        ...customStyles
      }}
    >
      <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: customStyles.color || "#06b6d4", display: "inline-block", boxShadow: `0 0 8px ${customStyles.color || "#06b6d4"}` }}></span>
      {children}
    </span>
  );
}

function FraudMeter({ score }) {
  const value = Math.max(0, Math.min(100, score ?? 0));
  const color = value >= 70 ? "#f43f5e" : value >= 40 ? "#f59e0b" : "#06b6d4";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
      <div style={{ flex: 1, borderRadius: "4px", backgroundColor: "#18181b", overflow: "hidden", height: "8px", border: "1px solid #27272a" }}>
        <div
          style={{
            height: "100%",
            background: `linear-gradient(90deg, ${color}cc, ${color})`,
            width: `${value}%`,
            boxShadow: `0 0 10px ${color}`,
            transition: "all 0.6s cubic-bezier(0.4, 0, 0.2, 1)"
          }}
        />
      </div>
      <span style={{ fontSize: "11px", fontFamily: "monospace", color: color, fontWeight: "bold", width: "32px", textAlign: "right" }}>
        {value.toFixed(0)}%
      </span>
    </div>
  );
}

function KpiCard({ label, value, sublabel, accentColor = "#f8fafc" }) {
  return (
    <div style={{ 
      borderRadius: "12px", 
      border: `1px solid #27272a`, 
      background: "linear-gradient(145deg, #121214, #0a0a0c)", 
      padding: "20px", 
      position: "relative",
      overflow: "hidden",
      boxShadow: "0 4px 20px rgba(0,0,0,0.4)"
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "1px", background: `linear-gradient(90deg, transparent, ${accentColor}44, transparent)` }} />
      <p style={{ fontSize: "11px", textTransform: "uppercase", color: "#52525b", margin: "0 0 8px 0", letterSpacing: "0.1em", fontWeight: "600" }}>
        {label}
      </p>
      <p style={{ fontSize: "28px", fontWeight: "700", margin: 0, color: accentColor, fontFamily: "monospace", letterSpacing: "-0.03em" }}>{value}</p>
      {sublabel && <p style={{ fontSize: "11px", color: "#414144", margin: "6px 0 0 0", fontFamily: "monospace" }}>{sublabel}</p>}
    </div>
  );
}

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(-1);
  const [lastResult, setLastResult] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("submit");

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/orders?limit=30`);
      const data = await res.json();
      setOrders(data.orders ?? []);
    } catch (e) { console.error(e); }
  }, []);

  const fetchReturns = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/returns?limit=30`);
      const data = await res.json();
      setReturns(data.returns ?? []);
    } catch (e) { console.error(e); }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/notifications?limit=30`);
      const data = await res.json();
      setNotifications(data.notifications ?? []);
    } catch (e) { console.error(e); }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/analytics/raw`);
      const data = await res.json();
      setAnalytics(data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchReturns();
    fetchNotifications();
    fetchAnalytics();
  }, [fetchOrders, fetchReturns, fetchNotifications, fetchAnalytics]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedOrder || !reason.trim()) return;

    setSubmitting(true);
    setError("");
    setLastResult(null);
    setPipelineStage(0);

    const stageTimer = setInterval(() => {
      setPipelineStage((prev) => (prev < PIPELINE_STAGES.length - 1 ? prev + 1 : prev));
    }, 900);

    try {
      const res = await fetch(`${API_BASE}/api/returns/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: selectedOrder, reason }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.detail || "Submission failed");

      clearInterval(stageTimer);
      setPipelineStage(PIPELINE_STAGES.length);
      setLastResult(data);
      setReason("");
      fetchReturns();
      fetchNotifications();
      fetchAnalytics();
    } catch (err) {
      clearInterval(stageTimer);
      setPipelineStage(-1);
      setError(err.message || "Something went wrong talking to the agent pipeline.");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedOrderDetails = orders.find((o) => o.order_number === selectedOrder);

  return (
    <div style={{ 
      minHeight: "100vh", 
      backgroundColor: "#050507", 
      color: "#e4e4e7", 
      fontFamily: "system-ui, -apple-system, sans-serif", 
      paddingBottom: "60px",
      /* Edge-to-Edge Force Configuration */
      width: "100vw",
      marginLeft: "calc(-50vw + 50%)",
      marginRight: "calc(-50vw + 50%)",
      boxSizing: "border-box"
    }}>
      {/* Global CSS Injection for animations, custom scrollbars, and full responsiveness */}
      <style>{`
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: #050507; }
        ::-webkit-scrollbar-thumb { background: #27272a; border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: #3f3f46; }
        input, select, textarea { transition: all 0.2s ease-in-out; }
        input:focus, select:focus, textarea:focus { border-color: #06b6d4 !important; box-shadow: 0 0 12px rgba(6, 182, 212, 0.15) !important; }
        button { transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); }

        /* 📱 MOBILE RESPONSIVE MEDIA QUERIES */
        @media (max-width: 900px) {
          .header-container { padding: 14px 20px !important; flex-direction: column !important; gap: 12px !important; align-items: flex-start !important; }
          .main-content { padding: 20px 20px !important; }
          .kpi-grid { grid-template-columns: 1fr !important; gap: 12px !important; }
          .workspace-grid { grid-template-columns: 1fr !important; gap: 20px !important; }
          .pipeline-rail { flex-direction: column !important; align-items: flex-start !important; gap: 16px !important; padding: 0 !important; }
          .pipeline-connector { display: none !important; }
          .info-subgrid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* Header */}
      <header style={{ borderBottom: "1px solid #1f1f23", backgroundColor: "rgba(5, 5, 7, 0.75)", position: "sticky", top: 0, zIndex: 50, backdropFilter: "blur(12px)", width: "100%" }}>
        <div className="header-container" style={{ width: "100%", padding: "14px 40px", display: "flex", alignItems: "center", justifyContent: "space-between", boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ height: "36px", width: "48px", borderRadius: "10px", background: "linear-gradient(135deg, #06b6d4, #0891b2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#050507", fontWeight: "800", fontSize: "11px", letterSpacing: "0.05em", boxShadow: "0 0 15px rgba(6, 182, 212, 0.4)" }}>
              AERO
            </div>
            <div>
              <h1 style={{ fontSize: "15px", fontWeight: "700", margin: 0, color: "#f4f4f5", letterSpacing: "-0.01em" }}>Auto E-commerce Returns Optimizer</h1>
              <p style={{ fontSize: "11px", color: "#71717a", margin: 0, fontFamily: "monospace" }}>CORE SYSTEMS: AGI-PIPELINE v2.4</p>
            </div>
          </div>
          <StatusPill customStyles={{ backgroundColor: "rgba(16, 185, 129, 0.05)", color: "#34d399", borderColor: "rgba(16, 185, 129, 0.15)" }}>
            Engine Status // ONLINE
          </StatusPill>
        </div>
      </header>

      <main className="main-content" style={{ width: "100%", padding: "32px 40px", boxSizing: "border-box" }}>
        {/* KPI Panel */}
        <section style={{ marginBottom: "36px" }}>
          <h2 style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.2em", color: "#71717a", marginBottom: "16px" }}>Telemetry Network — Analytics Agent</h2>
          <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "20px" }}>
            <KpiCard label="Total Orders Managed" value={analytics?.total_orders ?? "—"} accentColor="#e2e8f0" />
            <KpiCard label="Processed Exits" value={analytics?.total_returns ?? "—"} accentColor="#a1a1aa" />
            <KpiCard label="Return Ratio" value={analytics ? `${analytics.overall_return_rate_pct}%` : "—"} accentColor="#22d3ee" />
            <KpiCard label="High Risk Flags" value={analytics?.fraud_flagged_count ?? "—"} sublabel="INDEX CRITERIA ≥ 60" accentColor="#fbbf24" />
          </div>
        </section>

        {/* Tab Controls */}
        <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #18181b", marginBottom: "28px", overflowX: "auto" }}>
          {[
            { id: "submit", label: "Agent Pipeline Console" },
            { id: "history", label: `Logs Storage (${returns.length})` },
            { id: "notifications", label: `Automated Dispatches (${notifications.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "12px 20px",
                fontSize: "13px",
                fontWeight: "600",
                backgroundColor: "transparent",
                border: "none",
                borderBottom: activeTab === tab.id ? "2px solid #22d3ee" : "2px solid transparent",
                color: activeTab === tab.id ? "#22d3ee" : "#52525b",
                cursor: "pointer",
                whiteSpace: "nowrap",
                textShadow: activeTab === tab.id ? "0 0 10px rgba(34, 211, 238, 0.3)" : "none"
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SUBMIT TAB */}
        {activeTab === "submit" && (
          <div className="workspace-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "28px" }}>
            {/* Left Side Form */}
            <div style={{ borderRadius: "14px", border: "1px solid #1f1f23", backgroundColor: "#0c0c0e", padding: "28px", boxShadow: "0 10px 30px rgba(0,0,0,0.3)" }}>
              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em", color: "#a1a1aa", marginBottom: "8px", fontWeight: "600" }}>Target Order Profile</label>
                  <select
                    value={selectedOrder}
                    onChange={(e) => setSelectedOrder(e.target.value)}
                    style={{ width: "100%", borderRadius: "8px", backgroundColor: "#050507", border: "1px solid #27272a", padding: "12px", color: "#f4f4f5", fontSize: "14px", outline: "none" }}
                    required
                  >
                    <option value="">Awaiting selection...</option>
                    {orders.map((o) => (
                      <option key={o.order_number} value={o.order_number}>
                        {o.order_number} — {o.product_name} (${o.price.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedOrderDetails && (
                  <div className="info-subgrid" style={{ borderRadius: "8px", backgroundColor: "#050507", border: "1px solid #18181b", padding: "14px", fontSize: "12px", color: "#a1a1aa", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>User: <span style={{ color: "#f4f4f5", fontWeight: "600" }}>{selectedOrderDetails.customer_name}</span></div>
                    <div>Class: <span style={{ color: "#67e8f9", fontWeight: "600", fontFamily: "monospace" }}>{selectedOrderDetails.category}</span></div>
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em", color: "#a1a1aa", marginBottom: "8px", fontWeight: "600" }}>User Issue Transcript</label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe the issue you're facing with your order..."
                    rows={4}
                    style={{ width: "100%", borderRadius: "8px", backgroundColor: "#050507", border: "1px solid #27272a", padding: "12px", color: "#f4f4f5", fontSize: "14px", resize: "none", boxSizing: "border-box", outline: "none", lineHeight: "1.5" }}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedOrder || !reason.trim()}
                  style={{ 
                    width: "100%", 
                    borderRadius: "8px", 
                    backgroundColor: (submitting || !selectedOrder || !reason.trim()) ? "#18181b" : "#06b6d4", 
                    color: (submitting || !selectedOrder || !reason.trim()) ? "#52525b" : "#050507", 
                    padding: "14px", 
                    fontSize: "14px", 
                    fontWeight: "700", 
                    border: "none", 
                    cursor: (submitting || !selectedOrder || !reason.trim()) ? "default" : "pointer",
                    boxShadow: (submitting || !selectedOrder || !reason.trim()) ? "none" : "0 4px 15px rgba(6, 182, 212, 0.25)"
                  }}
                >
                  {submitting ? "EXECUTING PIPELINE INSTRUCTIONS..." : "INITIALIZE AGENT SWARM"}
                </button>

                {error && <div style={{ color: "#f87171", backgroundColor: "rgba(239, 68, 68, 0.05)", border: "1px solid rgba(239, 68, 68, 0.15)", borderRadius: "8px", padding: "12px", fontSize: "12px", fontFamily: "monospace" }}>⚠️ ERROR: {error}</div>}
              </form>
            </div>

            {/* Right Side Progress & Logs */}
            <div style={{ borderRadius: "14px", border: "1px solid #1f1f23", backgroundColor: "#0c0c0e", padding: "28px", boxShadow: "0 10px 30px rgba(0,0,0,0.3)" }}>
              <h3 style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.2em", color: "#71717a", marginTop: 0, marginBottom: "24px" }}>Execution Sequence Graph</h3>

              {/* Graphical Node Strip */}
              <div className="pipeline-rail" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "32px", padding: "0 10px" }}>
                {PIPELINE_STAGES.map((stage, idx) => {
                  const isDone = pipelineStage > idx || pipelineStage === PIPELINE_STAGES.length;
                  const isActive = pipelineStage === idx;
                  return (
                    <React.Fragment key={stage.key}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                        <div
                          style={{
                            height: "36px",
                            width: "36px",
                            borderRadius: "10px",
                            border: "1px solid",
                            borderColor: isDone ? "#06b6d4" : isActive ? "#22d3ee" : "#27272a",
                            backgroundColor: isDone ? "rgba(6, 182, 212, 0.1)" : isActive ? "rgba(34, 211, 238, 0.05)" : "#050507",
                            color: isDone ? "#06b6d4" : isActive ? "#22d3ee" : "#52525b",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "12px",
                            fontWeight: "700",
                            fontFamily: "monospace",
                            boxShadow: isActive ? "0 0 12px rgba(34, 211, 238, 0.2)" : isDone ? "0 0 8px rgba(6, 182, 212, 0.1)" : "none"
                          }}
                        >
                          {isDone ? "✓" : `0${idx + 1}`}
                        </div>
                        <span style={{ fontSize: "11px", fontWeight: "500", color: isDone ? "#cbd5e1" : isActive ? "#22d3ee" : "#414144" }}>{stage.label}</span>
                      </div>
                      {idx < PIPELINE_STAGES.length - 1 && (
                        <div className="pipeline-connector" style={{ height: "1px", flex: 1, backgroundColor: pipelineStage > idx ? "#06b6d4" : "#27272a", transform: "translateY(-11px)", minWidth: "20px" }} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {!lastResult && pipelineStage === -1 && (
                <div style={{ border: "1px dashed #27272a", borderRadius: "8px", padding: "50px 20px", textAlign: "center", fontSize: "12px", color: "#52525b", fontFamily: "monospace", backgroundColor: "#050507" }}>
                  SYSTEM IDLE // AWAITING UPSTREAM AGENT ROUTING STIMULUS
                </div>
              )}

              {lastResult && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #18181b", paddingBottom: "12px" }}>
                    <div style={{ fontSize: "13px", color: "#a1a1aa", fontWeight: "500" }}>{lastResult.product_name} <span style={{ color: "#52525b" }}>•</span> <span style={{ color: "#f4f4f5" }}>{lastResult.customer_name}</span></div>
                    {(() => {
                      const style = DECISION_STYLES[lastResult.routing.decision] || { bg: "#18181b", text: "#f4f4f5", border: "#27272a", shadow: "transparent" };
                      return (
                        <StatusPill customStyles={{ backgroundColor: style.bg, color: style.text, borderColor: style.border, boxShadow: `0 0 10px ${style.shadow}` }}>
                          {lastResult.routing.decision}
                        </StatusPill>
                      );
                    })()}
                  </div>

                  <div className="info-subgrid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                    <div style={{ backgroundColor: "#050507", border: "1px solid #18181b", borderRadius: "8px", padding: "12px" }}>
                      <div style={{ fontSize: "10px", color: "#52525b", marginBottom: "6px", fontWeight: "600", textTransform: "uppercase" }}>Classification Target</div>
                      <div style={{ fontSize: "13px", fontWeight: "700", color: "#67e8f9", fontFamily: "monospace" }}>{lastResult.classification.category_key}</div>
                    </div>
                    <div style={{ backgroundColor: "#050507", border: "1px solid #18181b", borderRadius: "8px", padding: "12px" }}>
                      <div style={{ fontSize: "10px", color: "#52525b", marginBottom: "6px", fontWeight: "600", textTransform: "uppercase" }}>Fraud Risk Index</div>
                      <FraudMeter score={lastResult.fraud.fraud_risk_score} />
                    </div>
                  </div>

                  <div style={{ backgroundColor: "#050507", border: "1px solid #18181b", borderRadius: "8px", padding: "14px" }}>
                    <div style={{ fontSize: "10px", color: "#52525b", marginBottom: "6px", fontWeight: "600", textTransform: "uppercase" }}>Routing Agent Core Justification</div>
                    <div style={{ fontSize: "13px", color: "#d4d4d8", lineHeight: "1.5" }}>{lastResult.routing.justification}</div>
                  </div>

                  <div style={{ backgroundColor: "#050507", border: "1px solid #18181b", borderRadius: "8px", padding: "14px", borderLeft: "3px solid #06b6d4" }}>
                    <div style={{ fontSize: "10px", color: "#06b6d4", marginBottom: "6px", fontWeight: "600", textTransform: "uppercase", fontFamily: "monospace" }}>Outbound Comms Packet Created</div>
                    <div style={{ fontSize: "12px", fontFamily: "monospace", color: "#a1a1aa", fontWeight: "600", marginBottom: "6px" }}>SUBJ: {lastResult.communication.subject}</div>
                    <div style={{ fontSize: "13px", color: "#a1a1aa", backgroundColor: "rgba(255,255,255,0.01)", padding: "10px", borderRadius: "4px", border: "1px solid #141416", lineHeight: "1.4" }}>{lastResult.communication.body}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div style={{ borderRadius: "14px", border: "1px solid #1f1f23", backgroundColor: "#0c0c0e", overflow: "hidden", boxShadow: "0 10px 30px rgba(0,0,0,0.3)" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #18181b", color: "#52525b", backgroundColor: "rgba(255,255,255,0.01)" }}>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Order ID</th>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Item Spec</th>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Client</th>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Agent Class</th>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em", width: "140px" }}>Risk Metrics</th>
                    <th style={{ padding: "14px 20px", fontWeight: "600", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Resolution Status</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "40px", textAlign: "center", color: "#52525b", fontFamily: "monospace" }}>NO ARCHIVED PIPELINE RUNS LOCATED</td>
                    </tr>
                  ) : (
                    returns.map((r) => (
                      <tr key={r.return_id} style={{ borderBottom: "1px solid #141416", transition: "background 0.2s" }}>
                        <td style={{ padding: "14px 20px", fontFamily: "monospace", color: "#71717a" }}>{r.order_number ?? "—"}</td>
                        <td style={{ padding: "14px 20px", fontWeight: "600", color: "#e4e4e7" }}>{r.product_name ?? "—"}</td>
                        <td style={{ padding: "14px 20px", color: "#a1a1aa" }}>{r.customer_name ?? "—"}</td>
                        <td style={{ padding: "14px 20px", color: "#22d3ee", fontFamily: "monospace" }}>{r.category_key ?? "—"}</td>
                        <td style={{ padding: "14px 20px" }}><FraudMeter score={r.fraud_risk_score} /></td>
                        <td style={{ padding: "14px 20px" }}>
                          {r.routing_decision ? (
                            (() => {
                              const style = DECISION_STYLES[r.routing_decision] || { bg: "#18181b", text: "#f4f4f5", border: "#27272a" };
                              return (
                                <StatusPill customStyles={{ backgroundColor: style.bg, color: style.text, borderColor: style.border }}>
                                  {r.routing_decision}
                                </StatusPill>
                              );
                            })()
                          ) : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === "notifications" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {notifications.length === 0 ? (
              <div style={{ border: "1px dashed #27272a", borderRadius: "14px", padding: "50px", textAlign: "center", fontSize: "12px", color: "#52525b", fontFamily: "monospace", backgroundColor: "#0c0c0e" }}>
                BUFFER EMPTY // NO COMMUNICATIONS DISPATCHED BY AUDIT AGENT
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} style={{ borderRadius: "14px", border: "1px solid #1f1f23", backgroundColor: "#0c0c0e", padding: "20px", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div style={{ fontWeight: "700", fontSize: "14px", color: "#22d3ee" }}>{n.subject}</div>
                    <div style={{ fontSize: "11px", fontFamily: "monospace", color: "#52525b" }}>{n.sent_at ? new Date(n.sent_at).toLocaleTimeString() : ""}</div>
                  </div>
                  <div style={{ fontSize: "12px", color: "#71717a", marginBottom: "12px", fontFamily: "monospace" }}>ADDR: {n.recipient_email}</div>
                  <div style={{ fontSize: "13px", color: "#d4d4d8", backgroundColor: "#050507", padding: "14px", borderRadius: "6px", border: "1px solid #18181b", lineHeight: "1.5" }}>{n.body}</div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}