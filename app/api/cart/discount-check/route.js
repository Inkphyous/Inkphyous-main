import { NextResponse } from "next/server";
import { getSupabaseAdmin, hasSupabaseAdminEnv } from "@/lib/supabase/server";
import { adminDb } from "@/lib/firebase-admin";
import { extractBearerToken, getUidFromFirebaseIdToken } from "@/lib/firebase/serverAdminAuth";

export async function POST(request) {
  try {
    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const userId = await getUidFromFirebaseIdToken(idToken);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Invalid token" }, { status: 401 });
    }

    if (!hasSupabaseAdminEnv()) {
      return NextResponse.json({ success: false, error: "Supabase not configured" }, { status: 500 });
    }

    const { productRefIds } = await request.json();
    if (!Array.isArray(productRefIds) || productRefIds.length === 0) {
      return NextResponse.json({ success: false, error: "productRefIds array is required" }, { status: 400 });
    }

    // 1. Get user's purchase count from Firebase (same as coupon system)
    const historySnapshot = await adminDb.ref(`purchase_history/${userId}/purchaseCount`).once("value");
    const currentPurchaseCount = historySnapshot.val() || 0;
    const nextPurchaseNumber = currentPurchaseCount + 1;

    // 2. Fetch discount_valid_on_purchases for each product from Supabase
    const supabase = getSupabaseAdmin();
    const { data: products, error } = await supabase
      .from("catalog_products")
      .select("id, discount_valid_on_purchases")
      .in("id", productRefIds);

    if (error) {
      console.error("Supabase fetch error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // 3. Build eligibility map
    const eligibility = {};
    for (const product of (products || [])) {
      const validOn = product.discount_valid_on_purchases;
      // If column is null or not set, default to always eligible (backward compat)
      if (!validOn || !Array.isArray(validOn) || validOn.length === 0) {
        eligibility[product.id] = true;
      } else {
        // 99 means "always"
        eligibility[product.id] = validOn.includes(99) || validOn.includes(nextPurchaseNumber);
      }
    }

    return NextResponse.json({
      success: true,
      eligibility,
      nextPurchaseNumber,
    });
  } catch (error) {
    console.error("Discount check error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
