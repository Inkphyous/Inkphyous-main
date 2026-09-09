import { NextResponse } from "next/server";
import { getAuthorizedAdminEmail } from "@/lib/firebase/serverAdminAuth";
import { adminDb } from "@/lib/firebase-admin";

export async function GET(request) {
  const email = await getAuthorizedAdminEmail(request);
  if (!email) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb.ref("purchase_history").once("value");
    const data = snapshot.val();
    const history = data
      ? Object.entries(data).map(([userId, record]) => ({ userId, ...record }))
      : [];

    // Sort by most recent purchase
    history.sort((a, b) => new Date(b.lastPurchaseAt || 0) - new Date(a.lastPurchaseAt || 0));

    return NextResponse.json({ success: true, history });
  } catch (error) {
    console.error("Admin purchase history fetch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
