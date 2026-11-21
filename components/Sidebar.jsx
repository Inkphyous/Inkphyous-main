"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "./providers/StoreProvider";

export default function Sidebar() {
  const {
    viewMode,
    activeCategory,
    setActiveCategory,
    activeSubcategory,
    setActiveSubcategory,
    categories,
    categoryHierarchy,
    t,
    bannerConfig,
  } = useStore();
  const [showBannerPopup, setShowBannerPopup] = useState(false);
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

          {/* Categories with expanded subcategories */}
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              const catHierarchy = categoryHierarchy.find((c) => c.name === cat);
              const subcategories = catHierarchy?.subcategories || [];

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
                    {(t(cat.toLowerCase()) || cat).toUpperCase()}
                  </motion.button>

                  {/* Expanded subcategories below active category */}
                  <AnimatePresence>
                    {isActive && subcategories.length > 0 && (
                      <motion.div
                        className="sidebar__subcategory-container"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
                      >
                        {subcategories.map((sub) => {
                          const isSubActive = activeSubcategory === sub;
                          return (
                            <button
                              key={sub}
                              className={`sidebar__subcategory-item ${
                                isSubActive ? "sidebar__subcategory-item--active" : ""
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveSubcategory(sub);
                              }}
                            >
                              {(t(sub.toLowerCase()) || sub).toUpperCase()}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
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
              onClick={() => {
                setShowBannerPopup(true);
                setTimeout(() => setShowBannerPopup(false), 2000);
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
                  stroke="rgba(34,197,94,0.4)"
                  strokeWidth="1.5"
                />
                {/* Fold crease line on the pointed corner */}
                <line x1="0" y1="42" x2="42" y2="0" stroke="rgba(34,197,94,0.15)" strokeWidth="0.5" />
                {/* Tag hole */}
                <circle cx="82" cy="28" r="6" fill="none" stroke="rgba(34,197,94,0.4)" strokeWidth="1.2" />
                {/* Small string loop through hole */}
                <path d="M82 22 Q82 10 76 6" fill="none" stroke="rgba(200,200,200,0.3)" strokeWidth="0.8" />

                {(!bannerConfig || bannerConfig.template_type === "discount") ? (
                  <>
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
                      {bannerConfig?.content?.percentage || "15%"}
                    </text>
                    <text
                      x="82" y="140"
                      textAnchor="middle"
                      fill="#22c55e"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="24"
                      fontWeight="900"
                      letterSpacing="4"
                      filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.8))"
                    >
                      {bannerConfig?.content?.subtitle || "OFF"}
                    </text>
                    <line x1="50" y1="152" x2="114" y2="152" stroke="rgba(34,197,94,0.35)" strokeWidth="0.8" />
                    <text
                      x="82" y="174"
                      textAnchor="middle"
                      fill="#22c55e"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="14"
                      fontWeight="bold"
                      letterSpacing="3"
                      fontStyle="italic"
                      filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                    >
                      {bannerConfig?.content?.line1 || "ON FIRST"}
                    </text>
                    <text
                      x="82" y="196"
                      textAnchor="middle"
                      fill="#22c55e"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="14"
                      fontWeight="bold"
                      letterSpacing="3"
                      fontStyle="italic"
                      filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                    >
                      {bannerConfig?.content?.line2 || "ORDER"}
                    </text>
                  </>
                ) : (
                  <>
                    <text
                      x="82" y="110"
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="24"
                      fontWeight="900"
                      letterSpacing="1"
                      filter="drop-shadow(0px 3px 6px rgba(0,0,0,0.9))"
                    >
                      {bannerConfig?.content?.message ? bannerConfig.content.message.split(' ')[0] : "SURPRISE"}
                    </text>
                    <line x1="30" y1="130" x2="134" y2="130" stroke="rgba(34,197,94,0.35)" strokeWidth="0.8" />
                    <text
                      x="82" y="160"
                      textAnchor="middle"
                      fill="#22c55e"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="16"
                      fontWeight="bold"
                      letterSpacing="1"
                      filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                    >
                      {bannerConfig?.content?.message ? bannerConfig.content.message.split(' ').slice(1, 3).join(' ') : "IS WAITING"}
                    </text>
                    <text
                      x="82" y="190"
                      textAnchor="middle"
                      fill="#22c55e"
                      fontFamily="Georgia, 'Times New Roman', serif"
                      fontSize="16"
                      fontWeight="bold"
                      letterSpacing="1"
                      filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.7))"
                    >
                      {bannerConfig?.content?.message ? bannerConfig.content.message.split(' ').slice(3).join(' ') : "FOR YOU"}
                    </text>
                  </>
                )}

              </svg>
            </div>
          </div>
          
          {/* Banner Popup Text */}
          <AnimatePresence>
            {showBannerPopup && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{
                  color: "#000",
                  fontSize: "14px",
                  fontWeight: "bold",
                  textAlign: "center",
                  marginTop: "16px",
                  textTransform: "uppercase",
                  letterSpacing: "1px"
                }}
              >
                Check your bag
              </motion.div>
            )}
          </AnimatePresence>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
