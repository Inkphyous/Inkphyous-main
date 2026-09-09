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

    const { code } = await request.json();
    if (!code) {
      return NextResponse.json({ success: false, error: "Coupon code is required" }, { status: 400 });
    }

    const normalizedCode = code.toUpperCase().trim();

    // 1. Find the coupon by code
    const couponSnapshot = await adminDb
      .ref("coupons")
      .orderByChild("code")
      .equalTo(normalizedCode)
      .once("value");

    if (!couponSnapshot.exists()) {
      return NextResponse.json({ success: false, error: "Invalid coupon code" }, { status: 404 });
    }

    // Get the first (and should be only) matching coupon
    let couponId, coupon;
    couponSnapshot.forEach((child) => {
      couponId = child.key;
      coupon = child.val();
    });

    // 2. Check if coupon is active
    if (!coupon.isActive) {
      return NextResponse.json({ success: false, error: "This coupon is no longer active" }, { status: 400 });
    }

    // 3. Check expiry
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return NextResponse.json({ success: false, error: "This coupon has expired" }, { status: 400 });
    }

    // 4. Check max uses
    if (coupon.maxUses > 0 && (coupon.usedCount || 0) >= coupon.maxUses) {
      return NextResponse.json({ success: false, error: "This coupon has reached its usage limit" }, { status: 400 });
    }

    // 5. Get user's purchase count
    const historySnapshot = await adminDb.ref(`purchase_history/${userId}/purchaseCount`).once("value");
    const currentPurchaseCount = historySnapshot.val() || 0;
    const nextPurchaseNumber = currentPurchaseCount + 1;

    // 6. Check if the coupon is valid for this purchase number
    const validPurchases = coupon.validOnPurchases || [];
    if (!validPurchases.includes(nextPurchaseNumber)) {
      const ordinalSuffix = (n) => {
        const s = ["th", "st", "nd", "rd"];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
      };
      const validList = validPurchases.map(ordinalSuffix).join(", ");
      return NextResponse.json({
        success: false,
        error: `This coupon is valid only on your ${validList} purchase. This would be your ${ordinalSuffix(nextPurchaseNumber)} purchase.`,
      }, { status: 400 });
    }

    // 7. Return discount info
    return NextResponse.json({
      success: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minCartValue: coupon.minCartValue || 0,
      },
    });
  } catch (error) {
    console.error("Coupon validation error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
