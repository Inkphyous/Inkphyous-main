import { NextResponse } from "next/server";
import crypto from "crypto";
import { adminDb } from "@/lib/firebase-admin";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { buildCartResponse } from "@/app/api/cart/route";

const CLIENT_ID = process.env.PHONEPE_MERCHANT_ID;
const CLIENT_SECRET = process.env.PHONEPE_SALT_KEY;
const API_URL = process.env.PHONEPE_API_URL || "https://api-preprod.phonepe.com/apis/pg-sandbox";
const OAUTH_URL = process.env.PHONEPE_OAUTH_URL || "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token";
const REDIRECT_URL = process.env.PHONEPE_REDIRECT_URL || "http://localhost:3000/checkout/payment-status";
const CALLBACK_URL = process.env.PHONEPE_CALLBACK_URL || "http://localhost:3000/api/phonepe/callback";

function generateOrderId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INK-${ts}-${rand}`;
}

async function getPhonePeAccessToken() {
  const response = await fetch(OAUTH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: `grant_type=client_credentials&client_id=${CLIENT_ID}&client_secret=${CLIENT_SECRET}`
  });

  const responseText = await response.text();
  let data;
  try {
    data = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Failed to parse OAuth token response. Status: ${response.status}. Body: ${responseText.slice(0, 200)}`);
  }

  if (!response.ok || !data.access_token) {
    throw new Error(`Failed to get OAuth token: ${data.message || JSON.stringify(data)}`);
  }
  return data.access_token;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      userId,
      userName,
      userEmail,
      userPhone,
      shippingAddress,
      billingAddress,
      couponCode,
    } = body;

    if (!userId || !shippingAddress || !billingAddress) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (!CLIENT_ID || !CLIENT_SECRET) {
      return NextResponse.json(
        { success: false, error: "Payment gateway not configured. Please set PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY." },
        { status: 400 }
      );
    }

    // Securely fetch cart and calculate amount
    const supabase = getSupabaseAdmin();
    const cartItems = await buildCartResponse(supabase, userId);

    if (!cartItems || cartItems.length === 0) {
      return NextResponse.json(
        { success: false, error: "Cart is empty" },
        { status: 400 }
      );
    }

    // Fetch user purchase count for product discounts
    const histSnapBase = await adminDb.ref(`purchase_history/${userId}/purchaseCount`).once("value");
    const nextPurchaseNumber = (histSnapBase.val() || 0) + 1;

    // Calculate total amount from trusted backend cart
    const subtotal = cartItems.reduce((total, item) => {
      const validOn = item.discountValidOnPurchases || [1,2,3,4,5,99];
      const isEligible = validOn.includes(99) || validOn.includes(nextPurchaseNumber);
      const price = isEligible ? (item.discountPriceINR || item.priceINR || 0) : (item.priceINR || 0);
      return total + price * (item.quantity || 1);
    }, 0);

    // Server-side coupon validation & discount
    let discountAmount = 0;
    let appliedCouponCode = null;
    if (couponCode) {
      const normalizedCode = couponCode.toUpperCase().trim();
      const couponSnap = await adminDb
        .ref("coupons")
        .orderByChild("code")
        .equalTo(normalizedCode)
        .once("value");

      if (couponSnap.exists()) {
        let coupon;
        couponSnap.forEach((child) => { coupon = child.val(); });

        const isValid =
          coupon.isActive &&
          (!coupon.expiresAt || new Date(coupon.expiresAt) >= new Date()) &&
          (coupon.maxUses === 0 || (coupon.usedCount || 0) < coupon.maxUses) &&
          subtotal >= (coupon.minCartValue || 0);

        if (isValid) {
          // Check purchase eligibility
          const histSnap = await adminDb.ref(`purchase_history/${userId}/purchaseCount`).once("value");
          const nextPurchase = (histSnap.val() || 0) + 1;
          if ((coupon.validOnPurchases || []).includes(nextPurchase)) {
            if (coupon.discountType === "percentage") {
              discountAmount = Math.round(subtotal * (coupon.discountValue / 100));
            } else {
              discountAmount = Math.min(coupon.discountValue, subtotal);
            }
            appliedCouponCode = normalizedCode;
          }
        }
      }
    }

    const calculatedAmount = Math.max(subtotal - discountAmount, 1); // min ₹1 for payment gateway
    const merchantTransactionId = generateOrderId();
    const amountInPaise = Math.round(calculatedAmount * 100);

    // Save initial order to Firebase RTDB
    const orderData = {
      orderId: merchantTransactionId,
      userId,
      userName: userName || "",
      userEmail: userEmail || "",
      userPhone: userPhone || "",
      cartItems,
      shippingAddress,
      billingAddress,
      subtotal,
      amount: calculatedAmount,
      amountInPaise,
      ...(appliedCouponCode && {
        couponCode: appliedCouponCode,
        discountAmount,
      }),
      status: "PENDING",
      paymentMethod: "PhonePe",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const orderRef = adminDb.ref(`orders/${merchantTransactionId}`);
    await orderRef.set(orderData);

    // Get OAuth Token
    const accessToken = await getPhonePeAccessToken();

    const baseUrl = request.nextUrl.origin;
    const dynamicRedirectUrl = `${baseUrl}/checkout/payment-status`;
    const dynamicCallbackUrl = `${baseUrl}/api/phonepe/callback`;

    // V2 Payload
    const payload = {
      merchantOrderId: merchantTransactionId,
      amount: amountInPaise,
      paymentFlow: {
        type: "PG_CHECKOUT",
        message: "Payment for Inkphyous order",
        merchantUrls: {
          redirectUrl: `${dynamicRedirectUrl}?transactionId=${merchantTransactionId}`,
          callbackUrl: dynamicCallbackUrl
        }
      }
    };

    // Call PhonePe V2 Checkout API
    const apiEndpoint = "/checkout/v2/pay";
    const phonepeResponse = await fetch(`${API_URL}${apiEndpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `O-Bearer ${accessToken}`
      },
      body: JSON.stringify(payload),
    });

    const phonepeResponseText = await phonepeResponse.text();
    let phonepeData;
    try {
      phonepeData = JSON.parse(phonepeResponseText);
    } catch (err) {
      throw new Error(`Failed to parse PhonePe API response. Status: ${phonepeResponse.status}. Body: ${phonepeResponseText.slice(0, 200)}`);
    }

    console.log("PhonePe API Response Status:", phonepeResponse.status);
    console.log("PhonePe API Response Body:", phonepeData);

    if (phonepeResponse.ok && phonepeData.redirectUrl) {
      return NextResponse.json({
        success: true,
        redirectUrl: phonepeData.redirectUrl,
        transactionId: merchantTransactionId,
      });
    }

    // Handle failure
    return NextResponse.json(
      {
        success: false,
        error: phonepeData.message || phonepeData.error || "Failed to initiate payment",
        code: phonepeData.code || "UNKNOWN",
        rawPhonepeData: phonepeData,
        status: phonepeResponse.status,
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("PhonePe initiate error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal server error", stack: error.stack },
      { status: 400 }
    );
  }
}
