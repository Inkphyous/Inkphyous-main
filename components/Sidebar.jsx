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

          {/* Wind sway keyframes */}
          <style>{`
            @keyframes tagSway {
              0%   { transform: rotate(0deg); }
              25%  { transform: rotate(1.5deg); }
              50%  { transform: rotate(-1deg); }
              75%  { transform: rotate(0.8deg); }
              100% { transform: rotate(0deg); }
            }
          `}</style>

          {/* Promotional Tag */}
          <div
            style={{
              marginTop: "48px",
              width: "100%",
              display: "flex",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                transformOrigin: "top left",
                animation: "tagSway 4s ease-in-out infinite",
                cursor: "pointer",
                width: "75%",
              }}
            >
              <svg
                viewBox="0 0 164 220"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ width: "100%", height: "auto", display: "block", filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.5))" }}
              >
                {/* Tag body with pointed top-left corner */}
                <polygon
                  points="42,0 164,0 164,220 0,220 0,42"
                  fill="#181818"
                  stroke="rgba(225,29,72,0.4)"
                  strokeWidth="1.5"
                />
                {/* Fold crease line on the pointed corner */}
                <line x1="0" y1="42" x2="42" y2="0" stroke="rgba(225,29,72,0.15)" strokeWidth="0.5" />
                {/* Tag hole */}
                <circle cx="82" cy="28" r="6" fill="none" stroke="rgba(225,29,72,0.4)" strokeWidth="1.2" />
                {/* Small string loop through hole */}
                <path d="M82 22 Q82 10 76 6" fill="none" stroke="rgba(200,200,200,0.3)" strokeWidth="0.8" />

                {/* 15% — big yellow number */}
                <text
                  x="82" y="105"
                  textAnchor="middle"
                  fill="#fbbf24"
                  fontFamily="Georgia, 'Times New Roman', serif"
                  fontSize="54"
                  fontWeight="900"
                  letterSpacing="-1"
                  filter="drop-shadow(0px 3px 6px rgba(0,0,0,0.9))"
                >
                  15%
                </text>

                {/* OFF */}
                <text
                  x="82" y="140"
                  textAnchor="middle"
                  fill="#e11d48"
                  fontFamily="Georgia, 'Times New Roman', serif"
                  fontSize="24"
                  fontWeight="900"
                  letterSpacing="4"
                  filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.8))"
                >
                  OFF
                </text>

                {/* Divider line */}
                <line x1="50" y1="152" x2="114" y2="152" stroke="rgba(225,29,72,0.35)" strokeWidth="0.8" />

                {/* ON FIRST */}
                <text
                  x="82" y="174"
                  textAnchor="middle"
                  fill="#e11d48"
                  fontFamily="Georgia, 'Times New Roman', serif"
                  fontSize="14"
                  fontWeight="bold"
                  letterSpacing="3"
                  fontStyle="italic"
                  filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                >
                  ON FIRST
                </text>

                {/* ORDER */}
                <text
                  x="82" y="196"
                  textAnchor="middle"
                  fill="#e11d48"
                  fontFamily="Georgia, 'Times New Roman', serif"
                  fontSize="14"
                  fontWeight="bold"
                  letterSpacing="3"
                  fontStyle="italic"
                  filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                >
                  ORDER
                </text>
              </svg>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
