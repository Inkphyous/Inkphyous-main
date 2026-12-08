"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "./providers/StoreProvider";

const panelVariants = {
  closed: {
    width: 0,
    opacity: 0,
    transition: {
      width: { duration: 0.34, ease: [0.4, 0, 0.2, 1], delay: 0.06 },
      opacity: { duration: 0.2, ease: [0.4, 0, 0.2, 1], delay: 0.16 },
    },
  },
  open: {
    width: "100%",
    opacity: 1,
    transition: {
      width: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
      opacity: { duration: 0.18, ease: "easeOut" },
    },
  },
};

const innerVariants = {
  closed: {
    transition: {
      staggerChildren: 0.03,
      staggerDirection: -1,
    },
  },
  open: {
    transition: {
      delayChildren: 0.08,
      staggerChildren: 0.065,
    },
  },
};

const colVariants = {
  closed: {
    opacity: 0,
    x: -16,
    y: 6,
    transition: { duration: 0.18, ease: [0.4, 0, 0.2, 1] },
  },
  open: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function MenuBar() {
  const {
    viewMode,
    categories,
    activeCategory,
    menuBarOpen,
    setMenuBarOpen,
    menuFilter,
    selectMenuCategory,
    selectMenuSubcategory,
    resetMenuFilter,
    menuSubcategoriesByWear,
    t,
  } = useStore();

  const containerRef = useRef(null);
  const isVisible = viewMode === "carousel" || viewMode === "grid";

  useEffect(() => {
    if (!menuBarOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuBarOpen(false);
    };
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setMenuBarOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuBarOpen, setMenuBarOpen]);

  useEffect(() => {
    if (viewMode === "pdp" && menuBarOpen) {
      setMenuBarOpen(false);
    }
  }, [viewMode, menuBarOpen, setMenuBarOpen]);

  if (!isVisible) return null;

  const isSubSelected = (sub) =>
    menuFilter?.type === "subcategory" &&
    String(menuFilter.value).toLowerCase() === String(sub).toLowerCase();

  const isCatSelected = (cat) =>
    (menuFilter?.type === "category" && menuFilter.value === cat) ||
    (!menuFilter && viewMode === "carousel" && activeCategory === cat);

  return (
    <div ref={containerRef} className="menubar-root">
      {/* Two-line Menu Icon morphing into red X */}
      <button
        type="button"
        className={`menubar-toggle ${menuBarOpen ? "menubar-toggle--open" : ""}`}
        onClick={() => setMenuBarOpen((prev) => !prev)}
        aria-label={menuBarOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuBarOpen}
      >
        <span className="menubar-toggle__line menubar-toggle__line--top" />
        <span className="menubar-toggle__line menubar-toggle__line--bottom" />
      </button>

      {/* Frosted Glass Horizontal Menu Bar (horizontal box expansion + staggered columns) */}
      <div className="menubar-anchor">
        <AnimatePresence>
          {menuBarOpen && (
            <motion.nav
              className="menubar-panel"
              aria-label="Catalog menu"
              variants={panelVariants}
              initial="closed"
              animate="open"
              exit="closed"
            >
              <motion.div className="menubar-panel__inner" variants={innerVariants}>
                {/* Col 1: New Arrivals (Resets to default All view) */}
                <motion.div className="menubar-col" variants={colVariants}>
                  <button
                    type="button"
                    className={`menubar-heading menubar-heading--btn ${!menuFilter ? "is-selected" : ""}`}
                    onClick={resetMenuFilter}
                  >
                    New Arrivals
                  </button>
                </motion.div>

                {/* Col 2: Top (Subcategories classified as top) */}
                <motion.div className="menubar-col" variants={colVariants}>
                  <div className="menubar-heading">Top</div>
                  <div className="menubar-list">
                    {menuSubcategoriesByWear.top.map((sub) => {
                      const selected = isSubSelected(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          className={`menubar-item ${selected ? "menubar-item--active" : ""}`}
                          onClick={() => {
                            if (selected) resetMenuFilter();
                            else selectMenuSubcategory(sub);
                          }}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>

                {/* Col 3: Bottom (Subcategories classified as bottom) */}
                <motion.div className="menubar-col" variants={colVariants}>
                  <div className="menubar-heading">Bottom</div>
                  <div className="menubar-list">
                    {menuSubcategoriesByWear.bottom.map((sub) => {
                      const selected = isSubSelected(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          className={`menubar-item ${selected ? "menubar-item--active" : ""}`}
                          onClick={() => {
                            if (selected) resetMenuFilter();
                            else selectMenuSubcategory(sub);
                          }}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>

                {/* Col 4: Concept (Categories) */}
                <motion.div className="menubar-col" variants={colVariants}>
                  <div className="menubar-heading">Concept</div>
                  <div className="menubar-list">
                    {categories.map((cat) => {
                      const selected = isCatSelected(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`menubar-item ${selected ? "menubar-item--active" : ""}`}
                          onClick={() => selectMenuCategory(cat)}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>

                {/* Col 5: Contact / Legalities / Social */}
                <motion.div className="menubar-col menubar-col--links" variants={colVariants}>
                  <Link
                    href="/contact"
                    className="menubar-heading menubar-heading--btn"
                    onClick={() => setMenuBarOpen(false)}
                  >
                    {t("contact")}
                  </Link>
                  <Link
                    href="/legal"
                    className="menubar-heading menubar-heading--btn"
                    onClick={() => setMenuBarOpen(false)}
                  >
                    {t("legalities")}
                  </Link>
                  <a
                    href="https://instagram.com/inkphyous"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="menubar-heading menubar-heading--btn"
                    onClick={() => setMenuBarOpen(false)}
                  >
                    {t("social")}
                  </a>
                </motion.div>
              </motion.div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
