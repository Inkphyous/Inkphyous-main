"use client";

import { Suspense, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/components/providers/StoreProvider";
import Header from "@/components/Header";
import MenuBar from "@/components/MenuBar";
import CategoryDots from "@/components/CategoryDots";
import Carousel from "@/components/Carousel";
import ProductDetail from "@/components/ProductDetail";
import GridView from "@/components/GridView";
import Footer from "@/components/Footer";

const LogoScene = dynamic(() => import("@/components/LogoScene"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "black",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          position: "fixed",
          bottom: "40px",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
          zIndex: 10001,
        }}
      >
        <p
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: "12px",
            color: "#999",
            fontWeight: 500,
            pointerEvents: "none",
            opacity: 0,
          }}
        >
          Loading...
        </p>
      </div>
    </div>
  ),
});

function HomePageInner() {
  const searchParams = useSearchParams();
  const openedFromQueryRef = useRef(false);
  const {
    showIntro,
    setShowIntro,
    viewMode,
    productsLoading,
    openPDPByProductAndVariant,
  } = useStore();

  useEffect(() => {
    if (productsLoading || openedFromQueryRef.current) return;

    let variantId = searchParams.get("variantId");
    let productId = searchParams.get("productId");

    if (!variantId && !productId && typeof window !== "undefined") {
      const sessionViewMode = sessionStorage.getItem("inkViewMode");
      if (sessionViewMode === "pdp") {
        productId = sessionStorage.getItem("inkProductId");
        variantId = sessionStorage.getItem("inkVariantId") || null;
      }
    }

    if (!variantId && !productId) return;

    openedFromQueryRef.current = true;
    openPDPByProductAndVariant({ productId, variantId });
  }, [productsLoading, searchParams, openPDPByProductAndVariant]);

  if (showIntro) {
    return <LogoScene onIntroComplete={() => setShowIntro(false)} />;
  }

  return (
    <>
      <Header />
      <MenuBar />
      <CategoryDots />

      {(viewMode === "carousel" || viewMode === "pdp") && <Carousel />}

      <AnimatePresence mode="wait">
        {viewMode === "grid" && <GridView key="grid" />}
      </AnimatePresence>

      <AnimatePresence>
        {viewMode === "pdp" && <ProductDetail key="pdp" />}
      </AnimatePresence>

      <Footer />
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomePageInner />
    </Suspense>
  );
}
