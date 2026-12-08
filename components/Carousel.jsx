"use client";

import { useEffect, useCallback, useRef, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "./providers/StoreProvider";
import ProductImage from "./ProductImage";
import ApparelSkeleton from "./ApparelSkeleton";

export default function Carousel() {
  const {
    filteredProducts: products,
    productsLoading,
    activeCategory,
    categories,
    activeCategoryIndex,
    goToCategoryIndex,
    isCategoryLoaded,
    menuBarOpen,
    menuFilter,
    allSubcategoriesMeta,
    activeIndex,
    setActiveIndex,
    colorMap,
    getImageByColorIndex,
    openPDP,
    pdpProductId,
    pdpVariantId,
    pdpCategoryVacantLeft,
    setPdpCategoryVacantLeft,
    setPdpVariantId,
    viewMode,
    t,
    language,
    bannerConfig,
    getWearType,
  } = useStore();

  const autoPlayRef = useRef(null);
  const isPDP = viewMode === "pdp";
  const [transitioning, setTransitioning] = useState(false);
  const prevIndexRef = useRef(activeIndex);
  const directionRef = useRef(1);
  const prevCatIdxRef = useRef(activeCategoryIndex);
  const catDirectionRef = useRef(1);
  const prevStageKeyRef = useRef(null);
  const shouldSlideCatRef = useRef(false);
  const touchRef = useRef({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });

  // Instagram-Reel-like scroll state: strictly 1 category per scroll gesture, non-infinite
  const wheelStateRef = useRef({
    lockedUntil: 0,
    lastEventTime: 0,
    gestureConsumed: false,
  });

  if (activeIndex !== prevIndexRef.current) {
    const len = products.length || 1;
    const diff = (activeIndex - prevIndexRef.current + len) % len;
    directionRef.current = diff <= len / 2 ? 1 : -1;
    prevIndexRef.current = activeIndex;
  }

  if (activeCategoryIndex !== prevCatIdxRef.current) {
    catDirectionRef.current = activeCategoryIndex > prevCatIdxRef.current ? 1 : -1;
    prevCatIdxRef.current = activeCategoryIndex;
  }

  const direction = directionRef.current;
  const catDirection = catDirectionRef.current;

  // Auto-advance every 4 seconds — stops during PDP or when 0/1 products
  useEffect(() => {
    if (viewMode !== "carousel" || products.length <= 1) return;
    autoPlayRef.current = setInterval(() => {
      const len = products.length || 1;
      setActiveIndex((prev) => (prev + 1) % len);
    }, 4000);
    return () => clearInterval(autoPlayRef.current);
  }, [viewMode, products.length, setActiveIndex]);

  const resetAutoPlay = useCallback(() => {
    clearInterval(autoPlayRef.current);
    if (viewMode === "carousel" && products.length > 1) {
      autoPlayRef.current = setInterval(() => {
        const len = products.length || 1;
        setActiveIndex((prev) => (prev + 1) % len);
      }, 4000);
    }
  }, [viewMode, products.length, setActiveIndex]);

  const nextProduct = useCallback(() => {
    if (!products.length) return;
    setActiveIndex((prev) => (prev + 1) % products.length);
    resetAutoPlay();
  }, [products.length, setActiveIndex, resetAutoPlay]);

  const prevProduct = useCallback(() => {
    if (!products.length) return;
    setActiveIndex((prev) => (prev - 1 + products.length) % products.length);
    resetAutoPlay();
  }, [products.length, setActiveIndex, resetAutoPlay]);

  const stepCategory = useCallback(
    (delta) => {
      if (categories.length <= 1) return;
      const target = activeCategoryIndex + delta;
      if (target < 0 || target >= categories.length) return; // Non-infinite bounds
      goToCategoryIndex(target);
    },
    [categories.length, activeCategoryIndex, goToCategoryIndex]
  );

  // Desktop mouse/trackpad vertical scroll for categories (1 category per scroll gesture)
  useEffect(() => {
    if (viewMode !== "carousel" || menuBarOpen) return;

    const handleWheel = (e) => {
      const absY = Math.abs(e.deltaY);
      const absX = Math.abs(e.deltaX);
      if (absY < 10 || absY < absX) return;

      const now = performance.now();
      const st = wheelStateRef.current;
      if (now - st.lastEventTime > 160) {
        st.gestureConsumed = false;
      }
      st.lastEventTime = now;

      if (now < st.lockedUntil || st.gestureConsumed) return;

      st.gestureConsumed = true;
      st.lockedUntil = now + 750;
      stepCategory(e.deltaY > 0 ? 1 : -1);
    };

    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => window.removeEventListener("wheel", handleWheel);
  }, [viewMode, menuBarOpen, stepCategory]);

  // Keyboard navigation: Left/Right for products, Up/Down for categories
  useEffect(() => {
    if (viewMode !== "carousel" || menuBarOpen) return;
    const handleKey = (e) => {
      if (e.key === "ArrowRight") nextProduct();
      if (e.key === "ArrowLeft") prevProduct();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        stepCategory(1);
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        stepCategory(-1);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [viewMode, menuBarOpen, nextProduct, prevProduct, stepCategory]);

  const openPDPWithTransition = useCallback(
    (productIndex) => {
      setTransitioning(true);
      openPDP(productIndex);
      setTimeout(() => {
        setTransitioning(false);
      }, 350);
    },
    [openPDP]
  );

  const handleProductClick = useCallback(
    (i) => {
      resetAutoPlay();
      if (i === activeIndex) {
        const target = products[i];
        if (target?.status === "coming_soon" || target?.isPublished === false) return;
        openPDPWithTransition(i);
      } else {
        setActiveIndex(i);
        if (isPDP) {
          setTimeout(() => openPDP(i), 350);
        }
      }
    },
    [activeIndex, isPDP, openPDP, openPDPWithTransition, products, setActiveIndex, resetAutoPlay]
  );

  const activeProduct = products[activeIndex] || products[0];
  const pdpCenterProduct = useMemo(() => {
    if (!pdpProductId) return activeProduct;
    return products.find((product) => product.id === pdpProductId) || activeProduct;
  }, [pdpProductId, activeProduct, products]);

  const variants = pdpCenterProduct?.variants || [];
  const vLen = variants.length;
  const currentVariantIdx = variants.findIndex((v) => v.id === (pdpVariantId || variants[0]?.id));
  const safeVariantIdx = currentVariantIdx === -1 ? 0 : currentVariantIdx;

  const isJerseyPDP =
    isPDP &&
    (String(pdpCenterProduct?.category || "").toLowerCase().includes("jersey") ||
      String(pdpCenterProduct?.subcategory || "").toLowerCase().includes("jersey"));

  const swipeToNeighbor = useCallback(
    (dir) => {
      if (!isPDP) {
        if (dir === "next") nextProduct();
        if (dir === "prev") prevProduct();
        return;
      }

      if (vLen <= 1) return;

      if (vLen === 2) {
        if (dir === "next" && safeVariantIdx === 1) return;
        if (dir === "prev" && safeVariantIdx === 0) return;
      }

      const nextIdx =
        dir === "next"
          ? (safeVariantIdx + 1) % vLen
          : (safeVariantIdx - 1 + vLen) % vLen;
      setPdpCategoryVacantLeft(false);
      setPdpVariantId(variants[nextIdx].id);
    },
    [isPDP, nextProduct, prevProduct, vLen, safeVariantIdx, variants, setPdpCategoryVacantLeft, setPdpVariantId]
  );

  useEffect(() => {
    const handleSwipe = (e) => swipeToNeighbor(e.detail.dir);
    window.addEventListener("pdp-swipe", handleSwipe);
    return () => window.removeEventListener("pdp-swipe", handleSwipe);
  }, [swipeToNeighbor]);

  const handleTouchStart = (event) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      dx: 0,
      dy: 0,
    };
  };

  const handleTouchMove = (event) => {
    if (!touchRef.current.active) return;
    const touch = event.touches[0];
    if (!touch) return;
    touchRef.current.dx = touch.clientX - touchRef.current.startX;
    touchRef.current.dy = touch.clientY - touchRef.current.startY;
  };

  const handleTouchEnd = () => {
    if (!touchRef.current.active) return;
    const { dx, dy } = touchRef.current;
    touchRef.current.active = false;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Vertical swipe in carousel mode steps 1 category
    if (!isPDP && !menuBarOpen && absY > absX && absY >= 40) {
      stepCategory(dy < 0 ? 1 : -1);
      return;
    }

    // Horizontal swipe steps between products/variants
    if (absX >= 20 && absX >= absY) {
      swipeToNeighbor(dx < 0 ? "next" : "prev");
    }
  };

  const getProductSlot = (i) => {
    const len = products.length || 1;
    let delta = ((i - activeIndex) % len + len) % len;
    if (delta > len / 2) delta -= len;

    if (delta === 0) return "center";
    if (delta === -1) return "left";
    if (delta === 1) return "right";
    return delta < 0 ? "behindLeft" : "behindRight";
  };

  const variantTrackingRef = useRef({
    active: false,
    prevSafeVariantIdx: 0,
    continuousOffset: 0,
  });

  let displayActiveIndex = activeIndex;

  if (isPDP) {
    if (!variantTrackingRef.current.active) {
      variantTrackingRef.current = {
        active: true,
        prevSafeVariantIdx: safeVariantIdx,
        continuousOffset: 0,
      };
    } else if (variantTrackingRef.current.prevSafeVariantIdx !== safeVariantIdx) {
      const prev = variantTrackingRef.current.prevSafeVariantIdx;
      const curr = safeVariantIdx;

      let diff = curr - prev;
      if (vLen > 0) {
        if (diff > vLen / 2) diff -= vLen;
        else if (diff < -vLen / 2) diff += vLen;
      }

      variantTrackingRef.current.continuousOffset += diff;
      variantTrackingRef.current.prevSafeVariantIdx = curr;
    }

    displayActiveIndex = activeIndex + variantTrackingRef.current.continuousOffset;
  } else if (!isPDP && variantTrackingRef.current.active) {
    variantTrackingRef.current.active = false;
  }

  const carouselItems = useMemo(() => {
    if (isPDP && pdpCenterProduct && vLen > 0) {
      const baseProducts = [...products];
      let virtualId = 1;
      while (baseProducts.length < 3) {
        baseProducts.push({
          id: `virtual-pad-${virtualId++}`,
          name: pdpCenterProduct.name,
          isVirtual: true,
        });
      }

      const len = baseProducts.length;
      const rawCenterIdx = baseProducts.findIndex((p) => p.id === pdpCenterProduct.id);
      const centerIdx = rawCenterIdx === -1 ? 0 : rawCenterIdx;
      const nextIdx = (centerIdx + 1) % len;
      const prevIdx = (centerIdx - 1 + len) % len;
      const offset = variantTrackingRef.current.continuousOffset;

      return baseProducts.map((product, i) => {
        let ringSlot = -1;
        if (i === centerIdx) ringSlot = 0;
        else if (i === nextIdx) ringSlot = 1;
        else if (i === prevIdx) ringSlot = 2;

        if (ringSlot === -1) {
          return {
            key: product.id,
            slot: "hidden",
            product,
            variant: null,
            img: null,
            alt: product.name,
          };
        }

        let delta = ((ringSlot - offset) % 3 + 3) % 3;
        if (delta > 1) delta -= 3;

        if (delta === 0) {
          const currentVariant = variants[safeVariantIdx] || variants[0];
          return {
            key: product.id,
            slot: "center",
            product: pdpCenterProduct,
            variant: currentVariant,
            img: currentVariant.mainImage || currentVariant.image,
            alt: currentVariant.name || pdpCenterProduct.name,
          };
        } else if (delta === 1) {
          const rightVariant = variants[(safeVariantIdx + 1) % vLen];
          const isVacantRight = vLen <= 1 || (vLen === 2 && safeVariantIdx === 1);
          return {
            key: product.id,
            slot: isVacantRight ? "vacantRight" : "right",
            product: pdpCenterProduct,
            variant: isVacantRight ? null : rightVariant,
            img: isVacantRight ? null : (rightVariant.mainImage || rightVariant.image),
            alt: rightVariant?.name || pdpCenterProduct.name,
          };
        } else {
          const leftVariant = variants[(safeVariantIdx - 1 + vLen) % vLen];
          const isVacantLeft = vLen <= 1 || pdpCategoryVacantLeft || (vLen === 2 && safeVariantIdx === 0);
          return {
            key: product.id,
            slot: isVacantLeft ? "vacantLeft" : "left",
            product: pdpCenterProduct,
            variant: isVacantLeft ? null : leftVariant,
            img: isVacantLeft ? null : (leftVariant.mainImage || leftVariant.image),
            alt: leftVariant?.name || pdpCenterProduct.name,
          };
        }
      });
    }

    return products.map((product, i) => {
      const cIdx = colorMap[product.id] || 0;
      return {
        key: product.id,
        slot: getProductSlot(i),
        product,
        variant: null,
        img: getImageByColorIndex(product, cIdx),
        alt: product.name,
      };
    });
  }, [
    isPDP,
    pdpCenterProduct,
    vLen,
    variants,
    safeVariantIdx,
    pdpCategoryVacantLeft,
    products,
    activeIndex,
    displayActiveIndex,
    colorMap,
    getImageByColorIndex,
  ]);

  const slotStyles = {
    center: { x: "0%", y: "0%", scale: 1, opacity: 1, filter: "blur(0px)", zIndex: 10 },
    left: { x: "-85%", y: "4%", scale: 0.5, opacity: 0.5, filter: "blur(6px)", zIndex: 4 },
    right: { x: "80%", y: "4%", scale: 0.5, opacity: 0.5, filter: "blur(6px)", zIndex: 4 },
    vacantLeft: { x: "-85%", y: "4%", scale: 0.5, opacity: 0, filter: "blur(6px)", zIndex: 1 },
    vacantRight: { x: "80%", y: "4%", scale: 0.5, opacity: 0, filter: "blur(6px)", zIndex: 1 },
    behindLeft: { x: "-25%", y: "6%", scale: 0.2, opacity: 0, filter: "blur(14px)", zIndex: 1 },
    behindRight: { x: "25%", y: "6%", scale: 0.2, opacity: 0, filter: "blur(14px)", zIndex: 1 },
    hidden: { x: "0%", y: "8%", scale: 0.2, opacity: 0, filter: "blur(14px)", zIndex: 0 },
  };

  const brandVariants = {
    initial: (dir) => ({
      y: `${dir * 150}%`,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.35 },
    }),
    animate: {
      y: 0,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.35 },
    },
    exit: (dir) => ({
      y: `${dir * -150}%`,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0 },
    }),
  };

  const subtitleVariants = {
    initial: (dir) => ({
      y: `${dir * 150}%`,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.45 },
    }),
    animate: {
      y: 0,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.45 },
    },
    exit: (dir) => ({
      y: `${dir * -150}%`,
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0 },
    }),
  };

  if (viewMode === "grid") return null;

  const currentCatLoaded = !activeCategory || isCategoryLoaded(activeCategory);
  const isWaitingForCategory = productsLoading || (!currentCatLoaded && products.length === 0);

  const categoryLayerVariants = {
    initial: ({ dir, slide }) =>
      slide
        ? {
            y: `${dir * 22}vh`,
            opacity: 0,
          }
        : {
            y: 0,
            opacity: 1,
          },
    animate: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    },
    exit: ({ dir }) => ({
      y: `${dir * -22}vh`,
      opacity: 0,
      transition: { duration: 0.28, ease: [0.4, 0, 1, 1] },
    }),
  };

  const categoryStageKey =
    menuFilter?.type === "subcategory"
      ? `sub-${menuFilter.value}`
      : `cat-${activeCategory || "default"}`;

  if (prevStageKeyRef.current === null) {
    prevStageKeyRef.current = categoryStageKey;
  } else if (prevStageKeyRef.current !== categoryStageKey) {
    shouldSlideCatRef.current = true;
    prevStageKeyRef.current = categoryStageKey;
  }

  const catCustom = { dir: catDirection, slide: shouldSlideCatRef.current };

  if (isWaitingForCategory) {
    const firstSubMeta = allSubcategoriesMeta.find((m) => m.category === activeCategory);
    const skeletonWearType =
      menuFilter?.type === "subcategory"
        ? getWearType(menuFilter.value)
        : firstSubMeta?.wearType || "top";

    return (
      <div
        className="carousel"
        id="carousel-element"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait" custom={catCustom}>
          <motion.div
            key={categoryStageKey}
            className="carousel__cat-layer"
            custom={catCustom}
            variants={categoryLayerVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <div className="carousel__stage">
              <div className="carousel__item" style={{ zIndex: 10 }}>
                <div className="carousel__item-inner" style={{ width: "44vh", height: "44vh" }}>
                  <ApparelSkeleton wearType={skeletonWearType} />
                  <div className="carousel__shadow" />
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="carousel__info">
          {activeCategory && (
            <span className="carousel__category-label">{activeCategory}</span>
          )}
        </div>
      </div>
    );
  }

  if (products.length === 0 || !activeProduct) return null;

  const isProductComingSoon = (prod) =>
    Boolean(prod && (prod.status === "coming_soon" || prod.isPublished === false));
  const isActiveComingSoon = isProductComingSoon(activeProduct);
  const displayCategoryName = activeProduct.category || activeCategory || "";
  const isBannerEnabled = bannerConfig
    ? bannerConfig.is_active !== false && bannerConfig.content?.enabled !== false
    : true;
  const isDiscountBanner = !bannerConfig || bannerConfig.template_type === "discount";
  const bannerText = isDiscountBanner
    ? `${bannerConfig?.content?.percentage || "15%"} ${bannerConfig?.content?.subtitle || "OFF"} ${bannerConfig?.content?.line1 || "ON FIRST"} ${bannerConfig?.content?.line2 || "ORDER"}`
    : (bannerConfig?.content?.message || "SURPRISE IS WAITING FOR YOU");

  const renderBannerTrackItems = () => (
    <>
      {[0, 1].map((groupIdx) => (
        <div key={groupIdx} className="carousel__banner-group">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="carousel__banner-item">
              <span>{bannerText}</span>
              <span className="carousel__banner-dot" aria-hidden="true">•</span>
            </span>
          ))}
        </div>
      ))}
    </>
  );

  return (
    <div
      className={`carousel ${isPDP ? "carousel--pdp" : ""}`}
      id="carousel-element"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait" custom={catCustom}>
        <motion.div
          key={categoryStageKey}
          className="carousel__cat-layer"
          custom={catCustom}
          variants={categoryLayerVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <div className={`carousel__stage ${isPDP ? "carousel__stage--pdp" : ""}`}>
            {carouselItems.map(({ key, slot, product, img, alt }, idx) => {
          const isCenter = slot === "center";
          const isVisible = slot === "center" || slot === "left" || slot === "right";
          const isCenterComingSoon = !isPDP && isCenter && isProductComingSoon(product);
          const isJersey =
            String(product.category || "").toLowerCase().includes("jersey") ||
            String(product.subcategory || "").toLowerCase().includes("jersey");
          const frameClass =
            (isJerseyPDP && isPDP) || (isJersey && !isPDP)
              ? "carousel__img-frame carousel__img-frame--jersey"
              : "carousel__img-frame carousel__img-frame--standard";
          const wearType = getWearType(product.subcategory, product);

          return (
            <motion.div
              key={key}
              className="carousel__item"
              animate={{
                x: slotStyles[slot].x,
                y: slotStyles[slot].y,
                scale: slotStyles[slot].scale,
                opacity: slotStyles[slot].opacity,
                filter: slotStyles[slot].filter,
              }}
              whileHover={
                isVisible
                  ? { scale: slotStyles[slot].scale * 1.08, transition: { duration: 0.25 } }
                  : {}
              }
              initial={{ scale: slotStyles[slot].scale * 0.85, opacity: 0, x: slotStyles[slot].x, y: slotStyles[slot].y }}
              transition={{
                type: "spring",
                stiffness: 85,
                damping: 18,
                mass: 0.9,
              }}
              style={{
                zIndex: slotStyles[slot]?.zIndex || 0,
                cursor: isVisible && !isCenterComingSoon ? "pointer" : "default",
              }}
              onClick={() => {
                if (!isVisible) return;
                if (isPDP) {
                  if (slot === "left") {
                    swipeToNeighbor("prev");
                  } else if (slot === "right") {
                    swipeToNeighbor("next");
                  }
                  return;
                }
                handleProductClick(idx);
              }}
            >
              <div className="carousel__item-inner">
                <AnimatePresence initial={false}>
                  {slot !== "hidden" && slot !== "vacantLeft" && slot !== "vacantRight" && img && (
                    <motion.div
                      key={img}
                      className={`${frameClass} ${isCenter && !isPDP ? "float-breathing" : ""}`}
                      style={{ gridArea: "1 / 1" }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                    >
                      <ProductImage
                        src={img}
                        alt={alt}
                        wearType={wearType}
                        category={product.category}
                        subcategory={product.subcategory}
                        name={product.name}
                        loading={isVisible ? "eager" : "lazy"}
                        decoding="async"
                        style={{ width: "auto", height: "100%" }}
                        imgStyle={{
                          height: "100%",
                          width: "auto",
                          maxWidth: "none",
                          objectFit: "contain",
                          pointerEvents: "none",
                          userSelect: "none",
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="carousel__shadow" />
              </div>
            </motion.div>
          );
        })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Info section — only visible when NOT in PDP */}
      <AnimatePresence>
        {!isPDP && (
          <motion.div
            className="carousel__info"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {/* Mobile Dot Indicators for Homepage products */}
            <div className="mobile-dots" style={{ marginBottom: "6px" }}>
              <AnimatePresence mode="popLayout">
                {[-1, 0, 1].map((offset) => {
                  const absoluteIdx = activeIndex + offset;
                  return (
                    <motion.div
                      key={`home-dot-${absoluteIdx}`}
                      layout
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        width: offset === 0 ? 10 : 6,
                        height: offset === 0 ? 10 : 6,
                        backgroundColor: offset === 0 ? "var(--color-primary, #e11d48)" : "#000",
                      }}
                      exit={{ opacity: 0, scale: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 25 }}
                      className="mobile-dot"
                    />
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Active Category Name directly above brand title (replaces Concept 00) */}
            {displayCategoryName && (
              <div className="carousel__text-clip--category">
                <AnimatePresence mode="popLayout" custom={direction}>
                  <motion.span
                    key={`cat-label-${displayCategoryName}`}
                    className="carousel__category-label"
                    custom={direction}
                    variants={brandVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    {displayCategoryName}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}

            {/* Brand text */}
            <div className="carousel__text-clip--brand">
              <AnimatePresence mode="popLayout" custom={direction}>
                <motion.h2
                  key={`brand-${activeProduct.id}`}
                  className="carousel__brand"
                  custom={direction}
                  variants={brandVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {language === "ar" && activeProduct.brandAr ? activeProduct.brandAr : activeProduct.brand}
                </motion.h2>
              </AnimatePresence>
            </div>

            {/* Subtitle text */}
            <div className="carousel__text-clip--subtitle">
              <AnimatePresence mode="popLayout" custom={direction}>
                <motion.p
                  key={`sub-${activeProduct.id}`}
                  className="carousel__subtitle"
                  custom={direction}
                  variants={subtitleVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {language === "ar" && activeProduct.taglineAr ? activeProduct.taglineAr : activeProduct.tagline || activeProduct.summary}
                  {!isActiveComingSoon && ` | ₹${activeProduct.priceINR}`}
                </motion.p>
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              className={`carousel__see-more ${transitioning ? "carousel__see-more--transitioning" : ""}`}
              style={{ cursor: isActiveComingSoon ? "default" : "pointer" }}
              onClick={() => {
                if (!isActiveComingSoon) openPDPWithTransition(activeIndex);
              }}
              aria-disabled={isActiveComingSoon}
              whileHover={isActiveComingSoon ? undefined : { scale: 1.05 }}
              whileTap={isActiveComingSoon ? undefined : { scale: 0.95 }}
            >
              {isActiveComingSoon ? t("comingSoon") : t("seeMore")}
            </motion.button>

            {/* Mobile Banner Marquee (keeps exact existing position on mobile) */}
            {isBannerEnabled && (
              <div className={`carousel__mobile-banner ${transitioning ? "carousel__mobile-banner--transitioning" : ""}`}>
                <div className="carousel__mobile-banner-track">
                  {renderBannerTrackItems()}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Bottom Banner Marquee */}
      {!isPDP && isBannerEnabled && (
        <div className={`carousel__desktop-banner ${transitioning ? "carousel__mobile-banner--transitioning" : ""}`}>
          <div className="carousel__desktop-banner-track">
            {renderBannerTrackItems()}
          </div>
        </div>
      )}
    </div>
  );
}
