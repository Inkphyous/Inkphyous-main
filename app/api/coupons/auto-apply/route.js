import { NextResponse } from "next/server";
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

    const { cartTotal } = await request.json();
    if (cartTotal === undefined) {
      return NextResponse.json({ success: false, error: "cartTotal is required" }, { status: 400 });
    }

    // 1. Fetch all coupons
    const couponsSnap = await adminDb.ref("coupons").once("value");
    if (!couponsSnap.exists()) {
      return NextResponse.json({ success: true, coupon: null });
    }

    const allCoupons = [];
    couponsSnap.forEach((child) => {
      allCoupons.push({ id: child.key, ...child.val() });
    });

    // 2. Filter for auto-apply candidates
    const candidates = allCoupons.filter((c) => {
      if (!c.isAutoApply || !c.isActive) return false;
      if (c.expiresAt && new Date(c.expiresAt) < new Date()) return false;
      if (c.maxUses > 0 && (c.usedCount || 0) >= c.maxUses) return false;
      if (cartTotal < (c.minCartValue || 0)) return false;
      return true;
    });

    if (candidates.length === 0) {
      return NextResponse.json({ success: true, coupon: null });
    }

    // 3. Get user's next purchase number
    const historySnap = await adminDb.ref(`purchase_history/${userId}/purchaseCount`).once("value");
    const nextPurchase = (historySnap.val() || 0) + 1;

    // 4. Filter by purchase eligibility
    const eligibleCoupons = candidates.filter((c) => {
      const valid = c.validOnPurchases || [];
      return valid.includes(nextPurchase);
    });

    if (eligibleCoupons.length === 0) {
      return NextResponse.json({ success: true, coupon: null });
    }

    // 5. Find the best coupon (max discount)
    let bestCoupon = null;
    let maxDiscount = -1;

    for (const c of eligibleCoupons) {
      let discount = 0;
      if (c.discountType === "percentage") {
        discount = (cartTotal * c.discountValue) / 100;
      } else {
        discount = Math.min(c.discountValue, cartTotal);
      }

      if (discount > maxDiscount) {
        maxDiscount = discount;
        bestCoupon = c;
      }
    }

    if (!bestCoupon) {
      return NextResponse.json({ success: true, coupon: null });
    }

    return NextResponse.json({
      success: true,
      coupon: {
        code: bestCoupon.code,
        discountType: bestCoupon.discountType,
        discountValue: bestCoupon.discountValue,
        minCartValue: bestCoupon.minCartValue || 0,
      },
    });
  } catch (error) {
    console.error("Auto-apply coupon error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
