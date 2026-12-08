"use client";

import { useState, useEffect } from "react";
import { Save } from "lucide-react";

export default function AdminBanners({ idToken }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState("discount");
  const [bannerEnabled, setBannerEnabled] = useState(true);
  
  // Data models for the templates
  const [discountContent, setDiscountContent] = useState({
    percentage: "15%",
    subtitle: "OFF",
    line1: "ON FIRST",
    line2: "ORDER"
  });
  
  const [giftContent, setGiftContent] = useState({
    message: "SURPRISE IS WAITING FOR YOU"
  });

  useEffect(() => {
    const fetchBanner = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/banners");
        const data = await res.json();
        if (data.success && data.banner) {
          setActiveTemplate(data.banner.template_type);
          setBannerEnabled(
            data.banner.is_active !== false && data.banner.content?.enabled !== false
          );
          if (data.banner.template_type === "discount") {
            setDiscountContent((prev) => ({ ...prev, ...(data.banner.content || {}) }));
          } else if (data.banner.template_type === "gift") {
            setGiftContent((prev) => ({ ...prev, ...(data.banner.content || {}) }));
          }
        }
      } catch (err) {
        console.error("Failed to fetch banners:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchBanner();
  }, []);

  const persistBanner = async (nextEnabled = bannerEnabled, showAlert = true) => {
    if (!idToken) return false;
    setSaving(true);
    try {
      const content = activeTemplate === "discount" ? discountContent : giftContent;
      
      const res = await fetch("/api/admin/banners", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          template_type: activeTemplate,
          content: { ...content, enabled: nextEnabled },
          enabled: nextEnabled,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (showAlert) alert("Banner updated successfully!");
        return true;
      } else {
        alert(data.error || "Failed to update banner");
        return false;
      }
    } catch (err) {
      console.error("Failed to save banner:", err);
      alert("Error saving banner");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => persistBanner(bannerEnabled, true);

  const handleToggleEnabled = async () => {
    const nextEnabled = !bannerEnabled;
    setBannerEnabled(nextEnabled);
    await persistBanner(nextEnabled, false);
  };

  const s = {
    container: {
      display: "flex",
      flexDirection: "column",
      gap: "24px",
      padding: "20px",
      background: "#1e1e1f",
      borderRadius: "12px",
      border: "1px solid #3a3a3c",
      color: "#fff",
      maxWidth: "600px",
    },
    title: {
      fontSize: "20px",
      fontWeight: "bold",
      margin: 0,
      color: "#f3f4f6",
    },
    formGroup: {
      display: "flex",
      flexDirection: "column",
      gap: "8px",
    },
    label: {
      fontSize: "14px",
      color: "#d1d5db",
      fontWeight: "500",
    },
    select: {
      padding: "10px 14px",
      background: "#2a2a2c",
      border: "1px solid #3a3a3c",
      color: "#fff",
      borderRadius: "6px",
      fontSize: "14px",
      outline: "none",
    },
    input: {
      padding: "10px 14px",
      background: "#2a2a2c",
      border: "1px solid #3a3a3c",
      color: "#fff",
      borderRadius: "6px",
      fontSize: "14px",
      outline: "none",
    },
    saveButton: {
      padding: "10px 20px",
      background: "#e11d48",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      fontSize: "14px",
      fontWeight: "600",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      alignSelf: "flex-start",
      transition: "background 0.2s",
    },
  };

  if (loading) {
    return <div style={{ color: "#9ca3af" }}>Loading banner settings...</div>;
  }

  return (
    <div style={s.container}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <h2 style={s.title}>Banner Configuration</h2>
        <button
          type="button"
          onClick={handleToggleEnabled}
          disabled={saving}
          title={bannerEnabled ? "Click to hide banner on homepage" : "Click to show banner on homepage"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 14px",
            borderRadius: "999px",
            border: bannerEnabled ? "1px solid #16a34a" : "1px solid #52525b",
            background: bannerEnabled ? "#14532d" : "#27272a",
            color: bannerEnabled ? "#bbf7d0" : "#e4e4e7",
            fontSize: "12px",
            fontWeight: "700",
            letterSpacing: "0.6px",
            cursor: saving ? "wait" : "pointer",
            transition: "all 0.2s ease",
          }}
        >
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: bannerEnabled ? "#22c55e" : "#71717a",
            }}
          />
          {bannerEnabled ? "ON" : "OFF"}
        </button>
      </div>
      
      <div style={s.formGroup}>
        <label style={s.label}>Select Template</label>
        <select 
          style={s.select}
          value={activeTemplate}
          onChange={(e) => setActiveTemplate(e.target.value)}
        >
          <option value="discount">Discount Template (Percentage off)</option>
          <option value="gift">Gift Template (Custom message)</option>
        </select>
      </div>

      <hr style={{ border: "none", borderTop: "1px solid #3a3a3c", margin: "10px 0" }} />

      {activeTemplate === "discount" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={s.formGroup}>
            <label style={s.label}>Percentage (e.g. 15%)</label>
            <input 
              style={s.input} 
              value={discountContent.percentage}
              onChange={(e) => setDiscountContent(prev => ({ ...prev, percentage: e.target.value }))}
            />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Subtitle (e.g. OFF)</label>
            <input 
              style={s.input} 
              value={discountContent.subtitle}
              onChange={(e) => setDiscountContent(prev => ({ ...prev, subtitle: e.target.value }))}
            />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Line 1 (e.g. ON FIRST)</label>
            <input 
              style={s.input} 
              value={discountContent.line1}
              onChange={(e) => setDiscountContent(prev => ({ ...prev, line1: e.target.value }))}
            />
          </div>
          <div style={s.formGroup}>
            <label style={s.label}>Line 2 (e.g. ORDER)</label>
            <input 
              style={s.input} 
              value={discountContent.line2}
              onChange={(e) => setDiscountContent(prev => ({ ...prev, line2: e.target.value }))}
            />
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={s.formGroup}>
            <label style={s.label}>Custom Message</label>
            <input 
              style={s.input} 
              value={giftContent.message}
              onChange={(e) => setGiftContent(prev => ({ ...prev, message: e.target.value }))}
              placeholder="e.g. SURPRISE IS WAITING FOR YOU"
            />
          </div>
        </div>
      )}

      <button 
        style={{ ...s.saveButton, opacity: saving ? 0.7 : 1 }}
        onClick={handleSave}
        disabled={saving}
      >
        <Save size={16} />
        {saving ? "Saving..." : "Save Banner Configuration"}
      </button>
    </div>
  );
}
