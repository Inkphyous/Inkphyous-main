"use client";

import { useState, useEffect } from "react";
import { Search } from "lucide-react";

export default function AdminHistory({ idToken }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!idToken) return;
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/purchase-history", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const data = await res.json();
        if (data.success) setHistory(data.history || []);
      } catch (err) {
        console.error("Failed to fetch purchase history:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [idToken]);

  const filteredHistory = history.filter((record) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (record.name || "").toLowerCase().includes(q) ||
      (record.email || "").toLowerCase().includes(q) ||
      (record.userId || "").toLowerCase().includes(q)
    );
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Styles
  const s = {
    searchWrap: {
      position: "relative",
      maxWidth: "400px",
      marginBottom: "20px",
    },
    searchInput: {
      width: "100%",
      padding: "10px 14px 10px 38px",
      background: "#2a2a2c",
      border: "1px solid #3a3a3c",
      borderRadius: "8px",
      color: "#fff",
      fontSize: "13px",
      outline: "none",
      boxSizing: "border-box",
    },
    searchIcon: {
      position: "absolute",
      left: "12px",
      top: "50%",
      transform: "translateY(-50%)",
      color: "#6b7280",
      pointerEvents: "none",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "13px",
    },
    th: {
      textAlign: "left",
      padding: "12px 16px",
      borderBottom: "1px solid #3a3a3c",
      color: "#9f9f9f",
      fontSize: "10px",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "1.5px",
    },
    td: {
      padding: "14px 16px",
      borderBottom: "1px solid #2a2a2c",
      color: "#e5e5e5",
      verticalAlign: "middle",
    },
    countBadge: (count) => ({
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "32px",
      height: "32px",
      borderRadius: "50%",
      background: count >= 5 ? "#16a34a" : count >= 3 ? "#f59e0b" : "#c1121f",
      color: "#fff",
      fontWeight: 700,
      fontSize: "14px",
    }),
    emptyState: {
      background: "#1e1e20",
      border: "1px solid #3a3a3c",
      borderRadius: "12px",
      padding: "40px",
      textAlign: "center",
    },
    ordersList: {
      display: "flex",
      gap: "4px",
      flexWrap: "wrap",
    },
    orderChip: {
      padding: "2px 8px",
      borderRadius: "4px",
      background: "#2a2a2c",
      border: "1px solid #3a3a3c",
      fontSize: "10px",
      fontFamily: "monospace",
      color: "#9f9f9f",
    },
  };

  return (
    <section>
      <h1 className="admin-title">Purchase History</h1>
      <p className="admin-muted" style={{ marginBottom: "16px" }}>
        Customers whose orders have been moved to shipment. Purchase count increments on each shipped order.
      </p>

      <div style={s.searchWrap}>
        <Search size={16} style={s.searchIcon} />
        <input
          style={s.searchInput}
          placeholder="Search by name, email, or user ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="admin-muted">Loading purchase history...</p>
      ) : filteredHistory.length === 0 ? (
        <div style={s.emptyState}>
          <p style={{ color: "#9f9f9f", fontSize: "14px" }}>
            {searchQuery ? "No matching customers found." : "No purchase history yet."}
          </p>
          <p style={{ color: "#6b7280", fontSize: "12px" }}>
            {searchQuery
              ? "Try a different search term."
              : "Purchase history is recorded when orders are moved to shipment."}
          </p>
        </div>
      ) : (
        <div style={{ background: "#1e1e20", border: "1px solid #3a3a3c", borderRadius: "12px", overflow: "hidden" }}>
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>Customer</th>
                <th style={s.th}>Email</th>
                <th style={{ ...s.th, textAlign: "center" }}>Purchases</th>
                <th style={s.th}>Last Purchase</th>
                <th style={s.th}>Order IDs</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((record) => (
                <tr key={record.userId} style={{ transition: "background 0.15s" }} onMouseEnter={(e) => (e.currentTarget.style.background = "#252528")} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                  <td style={s.td}>
                    <div>
                      <div style={{ fontWeight: 600, color: "#fff" }}>{record.name || "—"}</div>
                      <div style={{ fontSize: "10px", color: "#6b7280", fontFamily: "monospace", marginTop: "2px" }}>
                        {record.userId}
                      </div>
                    </div>
                  </td>
                  <td style={s.td}>{record.email || "—"}</td>
                  <td style={{ ...s.td, textAlign: "center" }}>
                    <span style={s.countBadge(record.purchaseCount || 0)}>
                      {record.purchaseCount || 0}
                    </span>
                  </td>
                  <td style={s.td}>{formatDate(record.lastPurchaseAt)}</td>
                  <td style={s.td}>
                    <div style={s.ordersList}>
                      {(record.orders || []).slice(-5).map((oid) => (
                        <span key={oid} style={s.orderChip}>{oid}</span>
                      ))}
                      {(record.orders || []).length > 5 && (
                        <span style={{ ...s.orderChip, background: "#3a3a3c" }}>
                          +{(record.orders || []).length - 5} more
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ padding: "12px 16px", borderTop: "1px solid #3a3a3c", fontSize: "11px", color: "#6b7280" }}>
            Showing {filteredHistory.length} customer{filteredHistory.length !== 1 ? "s" : ""}
            {searchQuery ? ` matching "${searchQuery}"` : ""}
          </div>
        </div>
      )}
    </section>
  );
}
