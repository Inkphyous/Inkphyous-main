"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { buildProductsFromLocal } from "@/lib/catalog/composeProducts";
import { translations } from "@/translations/translations";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { ref, onValue } from "firebase/database";

const StoreContext = createContext();

function normalizeProductSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function mapServerCartItems(items = []) {
  return items.map((item) => ({
    cartItemId: item.id,
    id: item.productId,
    productRefId: item.productRefId || null,
    name: item.name,
    nameAr: item.nameAr,
    image: item.image,
    imageUrl: item.imageUrl || item.image,
    color: item.color,
    size: item.size,
    quantity: Number(item.quantity || 1),
    priceINR: Number(item.priceINR || 0),
    discountPriceINR: Number(item.discountPriceINR || item.priceINR || 0),
    discountValidOnPurchases: Array.isArray(item.discountValidOnPurchases) ? item.discountValidOnPurchases : [1,2,3,4,5,99],
  }));
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [catalogSource, setCatalogSource] = useState("local-fallback");
  const [productsLoading, setProductsLoading] = useState(true);
  
  const [bannerConfig, setBannerConfig] = useState(null);

  // View state: "carousel" | "pdp" | "grid"
  const [viewMode, setViewMode] = useState("carousel");
  const [prevViewMode, setPrevViewMode] = useState("carousel");

  const [activeIndex, setActiveIndex] = useState(0);
  const [colorMap, setColorMap] = useState({});

  const [pdpProductId, setPdpProductId] = useState(null);
  const [pdpVariantId, setPdpVariantIdState] = useState(null);
  const [pdpCategoryVacantLeft, setPdpCategoryVacantLeft] = useState(false);

  const [activeCategoryState, setActiveCategoryState] = useState(null);
  const [activeSubcategoryState, setActiveSubcategoryState] = useState(null);

  const setActiveSubcategory = useCallback((sub) => {
    setActiveSubcategoryState(sub);
    setActiveIndex(0);
  }, []);
  const activeSubcategory = activeSubcategoryState;

  const setActiveCategory = useCallback((cat) => {
    setActiveCategoryState(cat);
    setActiveSubcategoryState(null); // reset subcategory; will auto-select first in effect
    setActiveIndex(0);
  }, []);
  const activeCategory = activeCategoryState;

  const [cartItems, setCartItems] = useState([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [lastAddedItem, setLastAddedItem] = useState(null);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const [language, setLanguage] = useState("en");
  const [showIntroState, setShowIntroState] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const isRoot = window.location.pathname === "/";
      const searchParams = new URLSearchParams(window.location.search);
      const isPDP = searchParams.has("productId") || searchParams.has("variantId");
      const isPDPSession = sessionStorage.getItem("inkViewMode") === "pdp";
      
      // Show intro ONLY on the pure home page (no PDP params and not returning to PDP).
      if (!isRoot || isPDP || isPDPSession) {
        setShowIntroState(false);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("inkViewMode", viewMode);
      if (pdpProductId) sessionStorage.setItem("inkProductId", pdpProductId);
      if (pdpVariantId) sessionStorage.setItem("inkVariantId", pdpVariantId);
    }
  }, [viewMode, pdpProductId, pdpVariantId]);

  const setShowIntro = useCallback((val) => {
    setShowIntroState(val);
  }, []);

  const showIntro = showIntroState;
  const [contactPopupOpen, setContactPopupOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [editProfilePopupOpen, setEditProfilePopupOpen] = useState(false);

  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptMessage, setLoginPromptMessage] = useState("Login to continue");

  const [isPDPScrolledToBottom, setIsPDPScrolledToBottom] = useState(false);

  const wishlistProductIds = useMemo(() => {
    return new Set(
      (wishlistItems || [])
        .map((item) => item.productId || item.id)
        .filter(Boolean)
    );
  }, [wishlistItems]);

  const [categoriesData, setCategoriesData] = useState([]);
  const [subcategoryOrder, setSubcategoryOrder] = useState({});

  const categories = useMemo(() => {
    if (categoriesData.length > 0) {
      const activeCats = [...categoriesData]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((c) => c.name);
      const prodCats = new Set(products.map((p) => p.category).filter(Boolean));
      const result = activeCats.filter((c) => prodCats.has(c));
      for (const cat of prodCats) {
        if (!result.includes(cat)) result.push(cat);
      }
      return result;
    }
    const uniqueCats = [...new Set(products.map((p) => p.category).filter(Boolean))];
    return uniqueCats;
  }, [products, categoriesData]);

  const categoryHierarchy = useMemo(() => {
    const map = new Map();
    for (const cat of categories) {
      map.set(cat, new Set());
    }
    products.forEach((p) => {
      const cat = p.category || "Uncategorized";
      if (!map.has(cat)) map.set(cat, new Set());
      if (p.subcategory) map.get(cat).add(p.subcategory);
    });

    return Array.from(map.entries()).map(([name, subSet]) => {
      const catObj = categoriesData.find((c) => c.name === name);
      const catId = catObj?.id || name;
      const orderList = subcategoryOrder[catId] || subcategoryOrder[name] || [];
      const subs = Array.from(subSet);

      const sortedSubs = [...subs].sort((a, b) => {
        const idxA = orderList.indexOf(a);
        const idxB = orderList.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });

      return {
        name,
        subcategories: sortedSubs,
      };
    });
  }, [products, categories, categoriesData, subcategoryOrder]);

  // Auto-select first category and first subcategory when products load
  useEffect(() => {
    if (categories.length > 0 && !activeCategoryState) {
      const firstCat = categories[0];
      setActiveCategoryState(firstCat);
      const hierarchy = categoryHierarchy.find((c) => c.name === firstCat);
      if (hierarchy && hierarchy.subcategories.length > 0 && !activeSubcategoryState) {
        setActiveSubcategoryState(hierarchy.subcategories[0]);
      }
    }
  }, [categories, categoryHierarchy, activeCategoryState, activeSubcategoryState]);

  // Auto-select first subcategory when category changes
  useEffect(() => {
    if (activeCategoryState && !activeSubcategoryState) {
      const hierarchy = categoryHierarchy.find((c) => c.name === activeCategoryState);
      if (hierarchy && hierarchy.subcategories.length > 0) {
        setActiveSubcategoryState(hierarchy.subcategories[0]);
      }
    }
  }, [activeCategoryState, activeSubcategoryState, categoryHierarchy]);

  const filteredProducts = useMemo(() => {
    let list = products;
    if (activeCategory) {
      list = list.filter((p) => p.category === activeCategory);
    }
    if (activeSubcategory) {
      list = list.filter(
        (p) => String(p.subcategory || "").toLowerCase() === activeSubcategory.toLowerCase()
      );
    }
    return list;
  }, [products, activeCategory, activeSubcategory]);

  useEffect(() => {
    const fetchBanner = async () => {
      try {
        const res = await fetch("/api/admin/banners");
        const data = await res.json();
        if (data.success && data.banner) {
          setBannerConfig(data.banner);
        }
      } catch (err) {
        console.error("Failed to fetch banner config:", err);
      }
    };
    fetchBanner();
  }, []);

  useEffect(() => {
    // setActiveIndex(0) is now handled synchronously in setActiveCategory
  }, []);

  const activeProduct = filteredProducts[activeIndex] || filteredProducts[0] || null;

  const getProductIndexById = useCallback(
    (productId) => products.findIndex((product) => product.id === productId),
    [products]
  );

  const getProductByVariantId = useCallback(
    (variantId) =>
      products.find((product) =>
        (product.variants || []).some((variant) => variant.id === variantId)
      ),
    [products]
  );

  const openLoginPrompt = useCallback((message = "Login to continue") => {
    setLoginPromptMessage(message);
    setLoginPromptOpen(true);
  }, []);

  const closeLoginPrompt = useCallback(() => {
    setLoginPromptOpen(false);
  }, []);

  const requireAuth = useCallback(
    (message = "Login to continue") => {
      if (user?.uid) return true;
      openLoginPrompt(message);
      return false;
    },
    [openLoginPrompt, user]
  );

  const getImageByColorIndex = useCallback((product, colorIdx) => {
    const colorName = product.availableColors?.[colorIdx];
    if (!colorName) return product.image;
    const variant = (product.variants || []).find(
      (v) => String(v.color).toLowerCase() === String(colorName).toLowerCase()
    );
    return variant?.mainImage || variant?.image || product.image;
  }, []);

  const setPdpVariantId = useCallback(
    (variantId) => {
      setPdpVariantIdState(variantId);
      setPdpCategoryVacantLeft(false);
      if (!variantId) return;
      const product = getProductByVariantId(variantId);
      if (!product) return;
      const variant = (product.variants || []).find((v) => v.id === variantId);
      if (!variant) return;
      const colorIndex = (product.availableColors || []).findIndex(
        (color) => String(color).toLowerCase() === String(variant.color).toLowerCase()
      );
      if (colorIndex !== -1) {
        setColorMap((prev) => ({ ...prev, [product.id]: colorIndex }));
      }
    },
    [getProductByVariantId]
  );

  const openProductById = useCallback(
    (productId, variantId = null, vacantLeft = true) => {
      let fIdx = filteredProducts.findIndex((p) => p.id === productId);
      if (fIdx === -1) {
        setActiveCategoryState("All");
        fIdx = products.findIndex((p) => p.id === productId);
      }
      if (fIdx === -1) return;

      const product = products.find((p) => p.id === productId);
      const colorIdx = colorMap[productId] || 0;
      const colorName = product.availableColors?.[colorIdx];
      let variant = variantId
        ? (product.variants || []).find((v) => v.id === variantId)
        : null;
      if (!variant) {
        variant =
          (product.variants || []).find(
            (v) => String(v.color).toLowerCase() === String(colorName).toLowerCase()
          ) || product.variants?.[0];
      }

      setPrevViewMode(viewMode);
      setActiveIndex(fIdx);
      setPdpProductId(product.id);
      setPdpVariantIdState(variant?.id || null);
      setPdpCategoryVacantLeft(vacantLeft);
      setViewMode("pdp");

      if (typeof window !== "undefined") {
        setTimeout(() => {
          const newUrl = `/?productId=${product.id}&variantId=${variant?.id || ""}`;
          window.history.pushState(null, "", newUrl);
        }, 500);
      }
    },
    [filteredProducts, products, colorMap, viewMode]
  );

  const openPDP = useCallback(
    (filteredIndex) => {
      const product = filteredProducts[filteredIndex];
      if (product) openProductById(product.id);
    },
    [filteredProducts, openProductById]
  );

  const openPDPByVariantId = useCallback(
    (variantId) => {
      if (!variantId) return;
      const product = getProductByVariantId(variantId);
      if (product) openProductById(product.id, variantId);
    },
    [getProductByVariantId, openProductById]
  );

  const openPDPByProductAndVariant = useCallback(
    ({ productId, variantId }) => {
      openProductById(productId, variantId);
    },
    [openProductById]
  );

  const switchPdpProduct = useCallback(
    (targetProductId) => {
      openProductById(targetProductId, null, false);
    },
    [openProductById]
  );

  const closePDP = useCallback(() => {
    setViewMode(prevViewMode === "pdp" ? "carousel" : prevViewMode);
    
    if (typeof window !== "undefined") {
      setTimeout(() => {
        window.history.pushState(null, "", "/");
      }, 500);
    }
    
    setTimeout(() => {
      setPdpProductId(null);
      setPdpVariantIdState(null);
      setPdpCategoryVacantLeft(false);
    }, 600);
  }, [prevViewMode]);

  const switchView = useCallback(
    (mode) => {
      setPrevViewMode(viewMode);
      setViewMode(mode);
    },
    [viewMode]
  );

  const setProductColor = useCallback((productId, colorIndex) => {
    setColorMap((prev) => ({ ...prev, [productId]: colorIndex }));

    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const colorName = product.availableColors?.[colorIndex];
    const variant = (product.variants || []).find(
      (v) => String(v.color).toLowerCase() === String(colorName).toLowerCase()
    );
    if (viewMode === "pdp" && product.id === pdpProductId && variant?.id) {
      setPdpVariantIdState(variant.id);
      setPdpCategoryVacantLeft(false);
      
      if (typeof window !== "undefined") {
        const newUrl = `/?productId=${product.id}&variantId=${variant.id}`;
        window.history.replaceState(null, "", newUrl);
      }
    }
  }, [products, viewMode, pdpProductId]);

  const [discountEligibility, setDiscountEligibility] = useState({});

  const syncCartFromServer = useCallback(async (userId) => {
    if (!userId) {
      setCartLoading(false);
      return;
    }
    setCartLoading(true);
    try {
      const response = await fetch(`/api/cart?userId=${encodeURIComponent(userId)}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data?.success) return;
      const parsedItems = mapServerCartItems(data.items || []);
      setCartItems(parsedItems);
      
      // check discount eligibility
      try {
        const productRefIds = parsedItems.map(item => item.productRefId).filter(Boolean);
        if (productRefIds.length > 0) {
          const userObj = auth.currentUser;
          if (userObj) {
            const token = await userObj.getIdToken();
            const eligRes = await fetch("/api/cart/discount-check", {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ productRefIds })
            });
            const eligData = await eligRes.json();
            if (eligData.success) {
              setDiscountEligibility(eligData.eligibility || {});
            }
          }
        }
      } catch (e) {
        console.error("Discount check failed", e);
      }
    } catch {
      // Keep current state on failure.
    } finally {
      setCartLoading(false);
    }
  }, []);

  const syncWishlistFromServer = useCallback(async (userId) => {
    if (!userId) return;
    try {
      const response = await fetch(`/api/wishlist?userId=${encodeURIComponent(userId)}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data?.success) return;
      setWishlistItems(data.items || []);
    } catch {
      // Keep current state on failure.
    }
  }, []);

  useEffect(() => {
    let dbUnsubscribe = null;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);

      if (currentUser) {
        const userRef = ref(db, `users/${currentUser.uid}`);
        dbUnsubscribe = onValue(userRef, (snapshot) => {
          setUserData(snapshot.exists() ? snapshot.val() : null);
        });
        Promise.all([
          syncCartFromServer(currentUser.uid),
          syncWishlistFromServer(currentUser.uid),
        ]);
      } else {
        setUserData(null);
        setCartItems([]);
        setWishlistItems([]);
        setCartLoading(false);
        if (dbUnsubscribe) {
          dbUnsubscribe();
          dbUnsubscribe = null;
        }
      }
    });

    return () => {
      unsubscribe();
      if (dbUnsubscribe) dbUnsubscribe();
    };
  }, [syncCartFromServer, syncWishlistFromServer]);

  const logout = useCallback(() => signOut(auth), []);

  const t = useCallback(
    (key, params = {}) => {
      const text = translations[language]?.[key] || key;
      if (params && Object.keys(params).length > 0) {
        let replacedText = text;
        Object.keys(params).forEach((param) => {
          replacedText = replacedText.replace(`{${param}}`, params[param]);
        });
        return replacedText;
      }
      return text;
    },
    [language]
  );

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        const data = await response.json();
        if (!active) return;
        if (response.ok && data?.success && Array.isArray(data.products) && data.products.length) {
          setProducts(data.products);
          if (Array.isArray(data.categories)) {
            setCategoriesData(data.categories);
          }
          if (data.subcategoryOrder) {
            setSubcategoryOrder(data.subcategoryOrder);
          }
          setCatalogSource(data.source || "supabase");
        } else {
          setProducts(buildProductsFromLocal());
          setCatalogSource("local-fallback");
        }
      } catch {
        if (!active) return;
        setProducts(buildProductsFromLocal());
        setCatalogSource("local-fallback");
      } finally {
        if (active) setProductsLoading(false);
      }
    };

    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setColorMap((prev) => {
      const next = {};
      products.forEach((_, i) => {
        next[i] = Number.isInteger(prev[i]) ? prev[i] : 0;
      });
      return next;
    });
    setActiveIndex((prev) => {
      if (!products.length) return 0;
      return Math.min(prev, products.length - 1);
    });
  }, [products]);

  const addToCart = useCallback(
    async (item) => {
      if (!requireAuth("Login to continue")) return false;

      try {
        const response = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.uid,
            productId: item.id,
            size: item.size,
            quantity: item.quantity || 1,
          }),
        });
        const data = await response.json();
        if (response.ok && data?.success) {
          setCartItems(mapServerCartItems(data.items || []));
          setLastAddedItem(item);
          setTimeout(() => setLastAddedItem(null), 3000);
          return true;
        }
      } catch {
        // no-op
      }
      return false;
    },
    [requireAuth, user]
  );

  const removeFromCart = useCallback(
    async (index) => {
      const current = cartItems[index];
      if (!current || !user?.uid || !current.cartItemId) return;
      try {
        const response = await fetch("/api/cart", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.uid, cartItemId: current.cartItemId }),
        });
        const data = await response.json();
        if (response.ok && data?.success) {
          setCartItems(mapServerCartItems(data.items || []));
        }
      } catch {
        // keep current UI
      }
    },
    [cartItems, user]
  );

  const updateQuantity = useCallback(
    async (index, newQuantity) => {
      const current = cartItems[index];
      if (!current || !user?.uid || !current.cartItemId) return;
      try {
        const response = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.uid,
            cartItemId: current.cartItemId,
            quantity: newQuantity,
          }),
        });
        const data = await response.json();
        if (response.ok && data?.success) {
          setCartItems(mapServerCartItems(data.items || []));
        }
      } catch {
        // keep current UI
      }
    },
    [cartItems, user]
  );

  const editCartItem = useCallback(
    async (cartItemId, newProductId, newSize) => {
      if (!user?.uid || !cartItemId) return;
      try {
        const response = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.uid,
            cartItemId,
            productId: newProductId,
            size: newSize,
          }),
        });
        const data = await response.json();
        if (response.ok && data?.success) {
          setCartItems(mapServerCartItems(data.items || []));
        }
      } catch {
        // keep current UI
      }
    },
    [user]
  );

  const isWishlisted = useCallback(
    (variantId) => wishlistProductIds.has(variantId),
    [wishlistProductIds]
  );

  const toggleWishlist = useCallback(
    async (variantId) => {
      if (!requireAuth("Login to continue")) return false;
      const alreadyWishlisted = wishlistProductIds.has(variantId);
      try {
        const response = await fetch("/api/wishlist", {
          method: alreadyWishlisted ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.uid, productId: variantId }),
        });
        const data = await response.json();
        if (response.ok && data?.success) {
          setWishlistItems(data.items || []);
          return true;
        }
      } catch {
        // no-op
      }
      return false;
    },
    [requireAuth, wishlistProductIds, user]
  );

  const removeFromWishlist = useCallback(
    async (variantId) => {
      if (!user?.uid) return;
      try {
        const response = await fetch("/api/wishlist", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.uid, productId: variantId }),
        });
        const data = await response.json();
        if (response.ok && data?.success) setWishlistItems(data.items || []);
      } catch {
        // no-op
      }
    },
    [user]
  );

  const cartTotal = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const isEligible = discountEligibility[item.productRefId] !== false;
        const price = isEligible ? (item.discountPriceINR || item.priceINR || 0) : (item.priceINR || 0);
        return sum + price * (item.quantity || 1);
      }, 0),
    [cartItems, discountEligibility]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const price = item.priceINR || 0;
        return sum + price * (item.quantity || 1);
      }, 0),
    [cartItems]
  );

  const cartProductDiscount = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const isEligible = discountEligibility[item.productRefId] !== false;
        if (!isEligible) return sum;
        const originalPrice = item.priceINR || 0;
        const discountPrice = item.discountPriceINR || originalPrice;
        const discount = Math.max(originalPrice - discountPrice, 0);
        return sum + discount * (item.quantity || 1);
      }, 0),
    [cartItems, discountEligibility]
  );

  const value = {
    products,
    catalogSource,
    productsLoading,
    filteredProducts,
    categories,
    activeIndex,
    setActiveIndex,
    activeProduct,
    colorMap,
    setProductColor,
    getImageByColorIndex,
    activeCategory,
    setActiveCategory,
    discountEligibility,

    viewMode,
    switchView,
    openPDP,
    closePDP,
    openPDPByVariantId,
    openPDPByProductAndVariant,
    switchPdpProduct,

    pdpProductId,
    pdpVariantId,
    setPdpVariantId,
    pdpCategoryVacantLeft,
    setPdpCategoryVacantLeft,

    cartItems,
    cartLoading,
    addToCart,
    removeFromCart,
    updateQuantity,
    editCartItem,
    cartTotal,
    cartSubtotal,
    cartProductDiscount,
    appliedCoupon,
    setAppliedCoupon,
    lastAddedItem,

    wishlistItems,
    isWishlisted,
    toggleWishlist,
    removeFromWishlist,

    language,
    setLanguage,
    t,

    showIntro,
    setShowIntro,
    contactPopupOpen,
    setContactPopupOpen,

    user,
    authLoading,
    logout,
    userData,
    editProfilePopupOpen,
    setEditProfilePopupOpen,

    loginPromptOpen,
    loginPromptMessage,
    openLoginPrompt,
    closeLoginPrompt,
    requireAuth,

    isPDPScrolledToBottom,
    setIsPDPScrolledToBottom,

    normalizeProductSlug,
    bannerConfig,

    activeSubcategory,
    setActiveSubcategory,
    categoryHierarchy,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
};

