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
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            whileHover={{ scale: 1.02, boxShadow: "0 0 20px rgba(225,29,72,0.3)" }}
            style={{
              marginTop: "20px",
              marginBottom: "20px",
              width: "100%",
              background: "linear-gradient(145deg, #0a0a0a 0%, #1c0508 100%)",
              border: "1px solid rgba(225, 29, 72, 0.25)",
              borderRadius: "8px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "24px 16px",
              textAlign: "center",
              boxShadow: "0 4px 15px rgba(0,0,0,0.6)",
              flexShrink: 0,
              cursor: "pointer",
              position: "relative",
              overflow: "hidden"
            }}
          >
            {/* Subtle glow effect inside */}
            <div style={{
              position: "absolute",
              top: "-50%",
              left: "-50%",
              width: "200%",
              height: "200%",
              background: "radial-gradient(circle, rgba(225,29,72,0.1) 0%, transparent 60%)",
              pointerEvents: "none"
            }} />
            
            <p
              style={{
                color: "#e11d48",
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: "20px",
                fontWeight: 800,
                textTransform: "uppercase",
                lineHeight: 1.1,
                margin: 0,
                letterSpacing: "1px",
                position: "relative",
                zIndex: 1
              }}
            >
              <span
                style={{
                  color: "#fbbf24",
                  fontSize: "48px",
                  display: "block",
                  marginBottom: "2px",
                  textShadow: "0 2px 10px rgba(251, 191, 36, 0.3)"
                }}
              >
                15%
              </span>
              OFF ON FIRST ORDER
            </p>
          </motion.div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
