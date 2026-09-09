"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, ToggleLeft, ToggleRight, Edit3, X, Save } from "lucide-react";

export default function AdminCoupons({ idToken }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    code: "",
    discountType: "percentage",
    discountValue: "",
    validOnPurchases: [1],
    maxUses: "",
    minCartValue: "",
    expiresAt: "",
    isAutoApply: false,
  });

  const fetchCoupons = async () => {
    if (!idToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (data.success) setCoupons(data.coupons || []);
    } catch (err) {
      console.error("Failed to fetch coupons:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, [idToken]);

  const resetForm = () => {
    setForm({
      code: "",
      discountType: "percentage",
      discountValue: "",
      validOnPurchases: [1],
      maxUses: "",
      minCartValue: "",
      expiresAt: "",
      isAutoApply: false,
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.code || !form.discountValue) {
      alert("Please fill in the coupon code and discount value.");
      return;
    }
    if (form.validOnPurchases.length === 0) {
      alert("Please select at least one purchase number.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        // Update existing
        await fetch("/api/admin/coupons", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ couponId: editingId, ...form }),
        });
      } else {
        // Create new
        const res = await fetch("/api/admin/coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify(form),
        });
        const data = await res.json();
        if (!data.success) {
          alert(data.error || "Failed to create coupon");
          setSaving(false);
          return;
        }
      }
      await fetchCoupons();
      resetForm();
    } catch (err) {
      console.error("Failed to save coupon:", err);
      alert("Failed to save coupon.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ couponId: coupon.id, isActive: !coupon.isActive }),
      });
      await fetchCoupons();
    } catch (err) {
      console.error("Failed to toggle coupon:", err);
    }
  };

  const handleDelete = async (couponId) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return;
    try {
      await fetch("/api/admin/coupons", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ couponId }),
      });
      await fetchCoupons();
    } catch (err) {
      console.error("Failed to delete coupon:", err);
    }
  };

  const handleEdit = (coupon) => {
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      validOnPurchases: coupon.validOnPurchases || [1],
      maxUses: coupon.maxUses || "",
      minCartValue: coupon.minCartValue || "",
      expiresAt: coupon.expiresAt ? coupon.expiresAt.slice(0, 16) : "",
      isAutoApply: Boolean(coupon.isAutoApply),
    });
    setEditingId(coupon.id);
    setShowForm(true);
  };

  const togglePurchaseNumber = (num) => {
    setForm((prev) => {
      const list = prev.validOnPurchases;
      if (list.includes(num)) {
        return { ...prev, validOnPurchases: list.filter((n) => n !== num) };
      }
      return { ...prev, validOnPurchases: [...list, num].sort((a, b) => a - b) };
    });
  };

  const isExpired = (coupon) => coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
  const isMaxedOut = (coupon) => coupon.maxUses > 0 && (coupon.usedCount || 0) >= coupon.maxUses;

  const getStatusBadge = (coupon) => {
    if (!coupon.isActive) return { label: "Inactive", bg: "#6b7280", color: "#fff" };
    if (isExpired(coupon)) return { label: "Expired", bg: "#dc2626", color: "#fff" };
    if (isMaxedOut(coupon)) return { label: "Maxed Out", bg: "#f59e0b", color: "#000" };
    return { label: "Active", bg: "#16a34a", color: "#fff" };
  };

  // Styles
  const s = {
    card: {
      background: "#1e1e20",
      border: "1px solid #3a3a3c",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "12px",
    },
    row: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" },
    code: { fontFamily: "monospace", fontSize: "20px", fontWeight: 700, letterSpacing: "2px", color: "#fff" },
    badge: (bg, color) => ({
      display: "inline-block",
      padding: "3px 10px",
      borderRadius: "20px",
      fontSize: "10px",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "1px",
      background: bg,
      color,
    }),
    meta: { fontSize: "12px", color: "#9f9f9f", marginTop: "8px" },
    input: {
      width: "100%",
      padding: "10px 14px",
      background: "#2a2a2c",
      border: "1px solid #3a3a3c",
      borderRadius: "8px",
      color: "#fff",
      fontSize: "13px",
      outline: "none",
      boxSizing: "border-box",
    },
    label: { fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "1px", color: "#9f9f9f", marginBottom: "6px", display: "block" },
    btn: (bg) => ({
      padding: "10px 20px",
      background: bg || "#c1121f",
      color: "#fff",
      border: "none",
      borderRadius: "8px",
      fontSize: "12px",
      fontWeight: 700,
      letterSpacing: "1px",
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      textTransform: "uppercase",
    }),
    iconBtn: {
      background: "transparent",
      border: "none",
      color: "#9f9f9f",
      cursor: "pointer",
      padding: "6px",
      borderRadius: "6px",
      display: "flex",
      alignItems: "center",
    },
    purchaseChip: (selected) => ({
      padding: "6px 14px",
      borderRadius: "20px",
      border: selected ? "2px solid #c1121f" : "1.5px solid #3a3a3c",
      background: selected ? "#c1121f" : "transparent",
      color: selected ? "#fff" : "#9f9f9f",
      cursor: "pointer",
      fontSize: "12px",
      fontWeight: 600,
    }),
  };

  return (
    <section>
      <div style={s.row}>
        <h1 className="admin-title">Coupons</h1>
        <button style={s.btn()} onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus size={14} />
          New Coupon
        </button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <div style={{ ...s.card, border: "1px solid #c1121f", marginTop: "12px" }}>
          <div style={s.row}>
            <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
              {editingId ? "Edit Coupon" : "Create New Coupon"}
            </h3>
            <button style={s.iconBtn} onClick={resetForm}><X size={18} /></button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
            <div>
              <label style={s.label}>Coupon Code</label>
              <input
                style={{ ...s.input, textTransform: "uppercase", fontFamily: "monospace", fontSize: "16px" }}
                placeholder="e.g. WELCOME10"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div>
              <label style={s.label}>Discount Type</label>
              <select
                style={s.input}
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value })}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat (₹)</option>
              </select>
            </div>
            <div>
              <label style={s.label}>
                Discount Value {form.discountType === "percentage" ? "(%)" : "(₹)"}
              </label>
              <input
                style={s.input}
                type="number"
                placeholder={form.discountType === "percentage" ? "e.g. 10" : "e.g. 150"}
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
              />
            </div>
            <div>
              <label style={s.label}>Max Uses (0 = Unlimited)</label>
              <input
                style={s.input}
                type="number"
                placeholder="0"
                value={form.maxUses}
                onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
              />
            </div>
            <div>
              <label style={s.label}>Min Cart Value (₹)</label>
              <input
                style={s.input}
                type="number"
                placeholder="0"
                value={form.minCartValue}
                onChange={(e) => setForm({ ...form, minCartValue: e.target.value })}
              />
            </div>
            <div>
              <label style={s.label}>Expires At (Optional)</label>
              <input
                style={s.input}
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value ? new Date(e.target.value).toISOString() : "" })}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                id="autoApply"
                checked={form.isAutoApply}
                onChange={(e) => setForm({ ...form, isAutoApply: e.target.checked })}
                style={{ width: "16px", height: "16px", cursor: "pointer" }}
              />
              <label htmlFor="autoApply" style={{ ...s.label, margin: 0, cursor: "pointer", color: "#fff" }}>
                Auto Apply (applied automatically in cart)
              </label>
            </div>
          </div>

          <div style={{ marginTop: "16px" }}>
            <label style={s.label}>Valid On Which Purchase?</label>
            <p style={{ fontSize: "11px", color: "#6b7280", margin: "0 0 8px 0" }}>
              Select which purchase number(s) this coupon is valid for. E.g., selecting &quot;1st&quot; means first-time buyers only.
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  style={s.purchaseChip(form.validOnPurchases.includes(num))}
                  onClick={() => togglePurchaseNumber(num)}
                >
                  {num === 1 ? "1st" : num === 2 ? "2nd" : num === 3 ? "3rd" : `${num}th`}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
            <button style={s.btn()} onClick={handleSave} disabled={saving}>
              <Save size={14} />
              {saving ? "Saving..." : editingId ? "Update Coupon" : "Create Coupon"}
            </button>
            <button style={s.btn("#3a3a3c")} onClick={resetForm}>Cancel</button>
          </div>
        </div>
      )}

      {/* Coupons List */}
      <div style={{ marginTop: "20px" }}>
        {loading ? (
          <p className="admin-muted">Loading coupons...</p>
        ) : coupons.length === 0 ? (
          <div style={{ ...s.card, textAlign: "center", padding: "40px" }}>
            <p style={{ color: "#9f9f9f", fontSize: "14px" }}>No coupons created yet.</p>
            <p style={{ color: "#6b7280", fontSize: "12px" }}>Click &quot;New Coupon&quot; to create your first discount code.</p>
          </div>
        ) : (
          coupons.map((coupon) => {
            const status = getStatusBadge(coupon);
            return (
              <div key={coupon.id} style={s.card}>
                <div style={s.row}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={s.code}>{coupon.code}</span>
                    <span style={s.badge(status.bg, status.color)}>{status.label}</span>
                    {coupon.isAutoApply && (
                      <span style={s.badge("#2563eb", "#fff")}>Auto Apply</span>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <button style={s.iconBtn} onClick={() => handleToggle(coupon)} title={coupon.isActive ? "Deactivate" : "Activate"}>
                      {coupon.isActive ? <ToggleRight size={22} color="#16a34a" /> : <ToggleLeft size={22} />}
                    </button>
                    <button style={s.iconBtn} onClick={() => handleEdit(coupon)} title="Edit">
                      <Edit3 size={16} />
                    </button>
                    <button style={{ ...s.iconBtn, color: "#ef4444" }} onClick={() => handleDelete(coupon.id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div style={{ ...s.meta, display: "flex", flexWrap: "wrap", gap: "16px", marginTop: "12px" }}>
                  <span>
                    <strong>Discount:</strong>{" "}
                    {coupon.discountType === "percentage"
                      ? `${coupon.discountValue}%`
                      : `₹${coupon.discountValue}`}
                  </span>
                  <span>
                    <strong>Valid on:</strong>{" "}
                    {(coupon.validOnPurchases || [])
                      .map((n) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`))
                      .join(", ")}{" "}
                    purchase
                  </span>
                  <span>
                    <strong>Uses:</strong> {coupon.usedCount || 0}
                    {coupon.maxUses > 0 ? ` / ${coupon.maxUses}` : " (unlimited)"}
                  </span>
                  {coupon.minCartValue > 0 && (
                    <span><strong>Min cart:</strong> ₹{coupon.minCartValue}</span>
                  )}
                  {coupon.expiresAt && (
                    <span>
                      <strong>Expires:</strong>{" "}
                      {new Date(coupon.expiresAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
