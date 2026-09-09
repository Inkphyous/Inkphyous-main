import { NextResponse } from "next/server";
import { getAuthorizedAdminEmail } from "@/lib/firebase/serverAdminAuth";
import { adminDb } from "@/lib/firebase-admin";
import crypto from "crypto";

// GET — list all coupons
export async function GET(request) {
  const email = await getAuthorizedAdminEmail(request);
  if (!email) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb.ref("coupons").once("value");
    const data = snapshot.val();
    const coupons = data
      ? Object.entries(data).map(([id, coupon]) => ({ id, ...coupon }))
      : [];
    return NextResponse.json({ success: true, coupons });
  } catch (error) {
    console.error("Admin coupons fetch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST — create a new coupon
export async function POST(request) {
  const email = await getAuthorizedAdminEmail(request);
  if (!email) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      code,
      discountType,
      discountValue,
      validOnPurchases,
      maxUses,
      minCartValue,
      expiresAt,
      isAutoApply,
    } = body;

    if (!code || !discountType || !discountValue || !validOnPurchases?.length) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: code, discountType, discountValue, validOnPurchases" },
        { status: 400 }
      );
    }

    // Check for duplicate code
    const existingSnapshot = await adminDb.ref("coupons").orderByChild("code").equalTo(code.toUpperCase()).once("value");
    if (existingSnapshot.exists()) {
      return NextResponse.json(
        { success: false, error: "A coupon with this code already exists." },
        { status: 409 }
      );
    }

    const couponId = `CPN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const couponData = {
      code: code.toUpperCase(),
      discountType, // "percentage" or "flat"
      discountValue: Number(discountValue),
      validOnPurchases: validOnPurchases.map(Number), // e.g. [1] or [1,2,3]
      maxUses: Number(maxUses) || 0, // 0 = unlimited
      usedCount: 0,
      minCartValue: Number(minCartValue) || 0,
      isActive: true,
      isAutoApply: Boolean(isAutoApply),
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt || null,
    };

    await adminDb.ref(`coupons/${couponId}`).set(couponData);
    return NextResponse.json({ success: true, coupon: { id: couponId, ...couponData } });
  } catch (error) {
    console.error("Admin coupon create error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// PATCH — update a coupon (toggle active, edit fields)
export async function PATCH(request) {
  const email = await getAuthorizedAdminEmail(request);
  if (!email) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { couponId, ...updates } = await request.json();
    if (!couponId) {
      return NextResponse.json({ success: false, error: "Missing couponId" }, { status: 400 });
    }

    // Don't allow modifying usedCount from client
    delete updates.usedCount;
    delete updates.createdAt;

    await adminDb.ref(`coupons/${couponId}`).update(updates);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin coupon update error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// DELETE — delete a coupon
export async function DELETE(request) {
  const email = await getAuthorizedAdminEmail(request);
  if (!email) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { couponId } = await request.json();
    if (!couponId) {
      return NextResponse.json({ success: false, error: "Missing couponId" }, { status: 400 });
    }

    await adminDb.ref(`coupons/${couponId}`).remove();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin coupon delete error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
