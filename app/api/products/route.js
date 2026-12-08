import { NextResponse } from "next/server";
import {
  buildProductsFromLocal,
  composeProductsFromCatalogRows,
} from "@/lib/catalog/composeProducts";
import { getSupabaseAdmin, hasSupabaseAdminEnv } from "@/lib/supabase/server";

function inferWearType(name) {
  return /jort|pant|short|trouser|bottom|track|jogger|cargo|denim|skirt/i.test(String(name || ""))
    ? "bottom"
    : "top";
}

function buildLocalMetadata(localProducts) {
  const catNames = [...new Set(localProducts.map((p) => p.category).filter(Boolean))];
  const categories = catNames.map((name, idx) => ({ id: name, name, slug: name.toLowerCase(), position: idx }));
  const subcategoryTypes = {};
  const allSubcategories = [];
  const seen = new Set();

  for (const p of localProducts) {
    if (p.subcategory && !seen.has(p.subcategory)) {
      seen.add(p.subcategory);
      const wearType = inferWearType(p.subcategory);
      subcategoryTypes[p.subcategory] = wearType;
      allSubcategories.push({
        name: p.subcategory,
        category: p.category,
        categoryId: p.category,
        wearType,
      });
    }
  }

  return { categories, allSubcategories, subcategoryTypes };
}

function localResponse(reason, categoryIndexParam = null) {
  const localProducts = buildProductsFromLocal();
  const { categories, allSubcategories, subcategoryTypes } = buildLocalMetadata(localProducts);
  let products = localProducts;

  if (categoryIndexParam !== null && categories.length > 0) {
    const idx = Math.max(0, Math.min(categoryIndexParam, categories.length - 1));
    const catName = categories[idx]?.name;
    products = localProducts.filter((p) => p.category === catName);
  }

  return NextResponse.json({
    success: true,
    source: "local-fallback",
    reason,
    products,
    categories,
    allSubcategories,
    subcategoryOrder: {},
    subcategoryTypes,
    categoryIndex: categoryIndexParam,
    totalCategories: categories.length,
  });
}

export async function GET(request) {
  let categoryIndexParam = null;
  try {
    if (request?.url) {
      const { searchParams } = new URL(request.url);
      const rawIdx = searchParams.get("categoryIndex");
      if (rawIdx !== null && rawIdx !== "" && Number.isInteger(Number(rawIdx))) {
        categoryIndexParam = Number(rawIdx);
      }
    }
  } catch (_) {}

  if (!hasSupabaseAdminEnv()) {
    return localResponse("Supabase env vars are not configured.", categoryIndexParam);
  }

  try {
    const supabase = getSupabaseAdmin();

    const [categoriesResult, productsResult, metaResult] = await Promise.all([
      supabase
        .from("product_categories")
        .select("*")
        .order("position", { ascending: true }),
      supabase
        .from("catalog_products")
        .select("*")
        .eq("is_active", true)
        .order("position", { ascending: true }),
      supabase
        .from("size_charts")
        .select("chart_data")
        .eq("category", "__catalog_order__")
        .single(),
    ]);

    const baseErrors = [categoriesResult.error, productsResult.error].filter(Boolean);
    if (baseErrors.length) {
      return localResponse(
        baseErrors.map((err) => err.message).join(" | ") || "Failed to load catalog rows.",
        categoryIndexParam
      );
    }

    const activeProducts = productsResult.data || [];
    if (!activeProducts.length) {
      return localResponse("Supabase catalog is empty.", categoryIndexParam);
    }

    const activeCatIdsWithProducts = new Set(activeProducts.map((p) => p.category_id).filter(Boolean));
    const orderedActiveCategories = (categoriesResult.data || []).filter(
      (c) => c.is_active !== false && activeCatIdsWithProducts.has(c.id)
    );

    if (!orderedActiveCategories.length) {
      return localResponse("No active categories with products found.", categoryIndexParam);
    }

    const subcategoryOrder = metaResult?.data?.chart_data?.subcategoryOrder || {};
    const storedTypes = metaResult?.data?.chart_data?.subcategoryTypes || {};
    const categorySubcategories = metaResult?.data?.chart_data?.categorySubcategories || {};
    const subcategoryTypes = { ...storedTypes };

    const allSubcategories = [];
    const seenCatSubPairs = new Set();

    for (const cat of orderedActiveCategories) {
      const prodsInCat = activeProducts.filter((p) => p.category_id === cat.id && p.subcategory);
      const extraFromCat = Array.isArray(categorySubcategories[cat.id]) ? categorySubcategories[cat.id] : [];
      const subNames = Array.from(
        new Set([...prodsInCat.map((p) => p.subcategory), ...extraFromCat].filter(Boolean))
      );
      const orderList = subcategoryOrder[cat.id] || subcategoryOrder[cat.name] || [];
      if (orderList.length > 0) {
        subNames.sort((a, b) => {
          const idxA = orderList.indexOf(a);
          const idxB = orderList.indexOf(b);
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          return 0;
        });
      }

      for (const subName of subNames) {
        const key = `${cat.id}|${subName}`;
        const wearType =
          subcategoryTypes[key] || subcategoryTypes[subName] || inferWearType(subName);
        if (!subcategoryTypes[key]) subcategoryTypes[key] = wearType;
        if (!subcategoryTypes[subName]) subcategoryTypes[subName] = wearType;
        const pairKey = `${cat.id}|${subName.toLowerCase()}`;
        if (!seenCatSubPairs.has(pairKey)) {
          seenCatSubPairs.add(pairKey);
          allSubcategories.push({
            name: subName,
            category: cat.name,
            categoryId: cat.id,
            wearType,
          });
        }
      }
    }

    let targetProducts = activeProducts;
    let resolvedCategoryIndex = null;
    if (categoryIndexParam !== null) {
      resolvedCategoryIndex = Math.max(0, Math.min(categoryIndexParam, orderedActiveCategories.length - 1));
      const targetCatId = orderedActiveCategories[resolvedCategoryIndex]?.id;
      targetProducts = activeProducts.filter((p) => p.category_id === targetCatId);
    }

    const targetProductIds = targetProducts.map((p) => p.id).filter(Boolean);
    if (!targetProductIds.length) {
      return NextResponse.json({
        success: true,
        source: "supabase",
        products: [],
        categories: orderedActiveCategories,
        allSubcategories,
        subcategoryOrder,
        subcategoryTypes,
        categoryIndex: resolvedCategoryIndex,
        totalCategories: orderedActiveCategories.length,
      });
    }

    const [colorsResult, variantsResult] = await Promise.all([
      supabase
        .from("product_colors")
        .select("*")
        .eq("is_active", true)
        .in("product_id", targetProductIds)
        .order("position", { ascending: true }),
      supabase
        .from("product_variants")
        .select("*")
        .eq("is_active", true)
        .in("product_ref_id", targetProductIds)
        .order("position", { ascending: true }),
    ]);

    const variantIds = (variantsResult.data || []).map((v) => v.product_id).filter(Boolean);

    const imagesResult = variantIds.length
      ? await supabase
          .from("product_variant_images")
          .select("variant_product_id,image_url,position,is_active")
          .eq("is_active", true)
          .in("variant_product_id", variantIds)
          .order("position", { ascending: true })
      : { data: [], error: null };

    let sizesResult = { data: [], error: null };
    if (variantIds.length) {
      try {
        sizesResult = await supabase
          .from("product_variant_sizes")
          .select("variant_product_id,size,in_stock,position")
          .in("variant_product_id", variantIds)
          .order("position", { ascending: true });
      } catch {
        sizesResult = { data: [], error: null };
      }
    }

    const errors = [colorsResult.error, variantsResult.error, imagesResult.error].filter(Boolean);
    if (errors.length) {
      return localResponse(
        errors.map((err) => err.message).join(" | ") || "Failed to load product variants.",
        categoryIndexParam
      );
    }

    const composedProducts = composeProductsFromCatalogRows({
      categories: orderedActiveCategories,
      products: targetProducts,
      colors: colorsResult.data || [],
      variants: variantsResult.data || [],
      variantImages: imagesResult.data || [],
      variantSizes: sizesResult.data || [],
    });

    return NextResponse.json({
      success: true,
      source: "supabase",
      products: composedProducts,
      categories: orderedActiveCategories,
      allSubcategories,
      subcategoryOrder,
      subcategoryTypes,
      categoryIndex: resolvedCategoryIndex,
      totalCategories: orderedActiveCategories.length,
    });
  } catch (error) {
    return localResponse(error?.message || "Unexpected products API error.", categoryIndexParam);
  }
}
