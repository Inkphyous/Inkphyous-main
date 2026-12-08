"use client";

import { motion } from "framer-motion";
import { useStore } from "./providers/StoreProvider";
import ProductImage from "./ProductImage";
import ApparelSkeleton from "./ApparelSkeleton";

export default function GridView() {
  const {
    gridProducts: products,
    productsLoading,
    viewMode,
    colorMap,
    setProductColor,
    getImageByColorIndex,
    openProductById,
    language,
    getWearType,
    menuFilter,
    resetMenuFilter,
    t,
  } = useStore();

  if (viewMode !== "grid") return null;

  return (
    <div className="grid-view">
      {menuFilter && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "13px",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "1.2px",
              color: "#e11d48",
            }}
          >
            {menuFilter.value}
          </span>
          <button
            type="button"
            onClick={resetMenuFilter}
            style={{
              fontSize: "11px",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "1px",
              padding: "4px 10px",
              borderRadius: "14px",
              border: "1px solid #d4d4d4",
              color: "#555",
              background: "#fff",
              cursor: "pointer",
            }}
          >
            Show All
          </button>
        </div>
      )}

      {productsLoading && products.length === 0 ? (
        <div className="grid-view__grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={`grid-skel-${idx}`} className="grid-view__item">
              <div className="grid-view__image-container">
                <ApparelSkeleton wearType={idx % 3 === 2 ? "bottom" : "top"} />
              </div>
              <div className="grid-view__details-card">
                <span className="grid-view__name" style={{ opacity: 0.4 }}>
                  Loading...
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-view__grid">
          {products.map((product, i) => {
            const cIdx = colorMap[product.id] || 0;
            const img = getImageByColorIndex(product, cIdx);
            const wearType = getWearType(product.subcategory, product);
            const isComingSoon =
              product.status === "coming_soon" || product.isPublished === false;

            return (
              <motion.div
                key={product.id}
                className="grid-view__item"
                style={{ cursor: isComingSoon ? "default" : "pointer" }}
                initial={{ opacity: 0, y: "30vh" }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: Math.min(i * 0.06, 0.4),
                  type: "spring",
                  stiffness: 150,
                  damping: 25,
                }}
                onClick={() => {
                  if (!isComingSoon) openProductById(product.id);
                }}
              >
                <div className="grid-view__image-container">
                  <ProductImage
                    src={img}
                    alt={`${product.name} - ${product.category || "Apparel"} by INKPHYOUS`}
                    wearType={wearType}
                    category={product.category}
                    subcategory={product.subcategory}
                    name={product.name}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="grid-view__image-overlay">
                    <span className="grid-view__brand">{product.brand}</span>
                    <span
                      className={`grid-view__price ${
                        isComingSoon ? "grid-view__price--coming-soon" : ""
                      }`}
                    >
                      {isComingSoon ? t("comingSoon") : `₹${product.priceINR}`}
                    </span>
                  </div>
                </div>

                <div className="grid-view__details-card">
                  <div className="grid-view__mobile-brand-price">
                    <span className="grid-view__brand">{product.brand}</span>
                    <span
                      className={`grid-view__price ${
                        isComingSoon ? "grid-view__price--coming-soon" : ""
                      }`}
                    >
                      {isComingSoon ? t("comingSoon") : `₹${product.priceINR}`}
                    </span>
                  </div>
                  <span className="grid-view__name">
                    {language === "ar" && (product.taglineAr || product.nameAr)
                      ? product.taglineAr || product.nameAr
                      : product.tagline || product.summary?.split("|")[0]?.trim()}
                  </span>

                  {/* Color dots */}
                  <div style={{ display: "flex", gap: "6px", paddingTop: "8px" }}>
                    {product.availableColors.map((color, idx) => {
                      const matchedVariant = (product.variants || []).find(
                        (variant) =>
                          String(variant.color).toLowerCase() === String(color).toLowerCase()
                      );

                      return (
                        <button
                          key={color}
                          onClick={(e) => {
                            e.stopPropagation();
                            setProductColor(product.id, idx);
                          }}
                          style={{
                            width: "14px",
                            height: "14px",
                            borderRadius: "50%",
                            backgroundColor:
                              matchedVariant?.colorHex || String(color).toLowerCase(),
                            border: cIdx === idx ? "2px solid #000" : "1px solid #ddd",
                            cursor: "pointer",
                            padding: 0,
                            transition: "all 0.2s ease",
                            transform: cIdx === idx ? "scale(1.2)" : "scale(1)",
                          }}
                          aria-label={`Select ${color}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
