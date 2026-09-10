"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "./providers/StoreProvider";

export default function Sidebar() {
  const { viewMode, activeCategory, setActiveCategory, categories, t } = useStore();
  const isVisible = viewMode === "carousel" || viewMode === "grid";

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          className="sidebar"
          initial={{ x: -220, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -220, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >

          {/* Categories — active one is large, others are small */}
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <div key={cat}>
                  <motion.button
                    className={`sidebar__category ${
                      isActive ? "sidebar__category--active" : "sidebar__category--sm"
                    }`}
                    onClick={() => setActiveCategory(cat)}
                    layout
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  >
                    {cat === "All" ? t("all").toUpperCase() : t(cat.toLowerCase()).toUpperCase()}
                  </motion.button>
                </div>
              );
            })}
          </div>

          <div style={{ flexGrow: 1 }} />

          {/* Promotional Banner */}
          <div
            style={{
              marginTop: "40px",
              marginBottom: "20px",
              aspectRatio: "3/4",
              width: "100%",
              backgroundColor: "#000",
              border: "1px solid #111", // subtle border matching dark theme
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
              textAlign: "center",
              boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
              flexShrink: 0
            }}
          >
            <p
              style={{
                color: "#e11d48", // red text
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: "26px",
                fontWeight: 800,
                textTransform: "uppercase",
                lineHeight: 1.1,
                margin: 0
              }}
            >
              <span
                style={{
                  color: "#fbbf24", // yellow text
                  fontSize: "56px",
                  display: "block",
                  marginBottom: "4px"
                }}
              >
                15%
              </span>
              OFF ON FIRST ORDER
            </p>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
