"use client";

import { motion } from "framer-motion";
import { useStore } from "./providers/StoreProvider";

export default function CategoryDots() {
  const {
    viewMode,
    categories,
    activeCategoryIndex,
    goToCategoryIndex,
  } = useStore();

  if (viewMode !== "carousel" || !categories.length) return null;

  return (
    <div className="category-dots" aria-label="Category scroll indicator">
      {categories.map((cat, idx) => {
        const isActive = idx === activeCategoryIndex;
        return (
          <motion.button
            key={cat}
            type="button"
            onClick={() => goToCategoryIndex(idx)}
            className={`category-dots__dot ${isActive ? "category-dots__dot--active" : ""}`}
            aria-label={`View category ${cat}`}
            title={cat}
            animate={{
              scale: isActive ? 1.35 : 1,
              backgroundColor: isActive ? "#e11d48" : "rgba(155, 155, 155, 0.72)",
            }}
            whileHover={{
              backgroundColor: "#000000",
              scale: isActive ? 1.4 : 1.25,
            }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          />
        );
      })}
    </div>
  );
}
