import { NextResponse } from "next/server";
import { getSupabaseAdmin, hasSupabaseAdminEnv } from "@/lib/supabase/server";
import { getAuthorizedAdminEmail } from "@/lib/firebase/serverAdminAuth";

export async function POST(request) {
  try {
    const email = await getAuthorizedAdminEmail(request);
    if (!email) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasSupabaseAdminEnv()) {
      return NextResponse.json({ success: false, error: "Supabase not configured" }, { status: 500 });
    }

    const { productId, validOnPurchases } = await request.json();

    if (!productId || !Array.isArray(validOnPurchases)) {
      return NextResponse.json(
        { success: false, error: "productId and validOnPurchases (array) are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("catalog_products")
      .update({ discount_valid_on_purchases: validOnPurchases })
      .eq("id", productId)
      .select("id, discount_valid_on_purchases")
      .single();

    if (error) {
      console.error("Supabase update error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, product: data });
  } catch (error) {
    console.error("Discount eligibility update error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const email = await getAuthorizedAdminEmail(request);
    if (!email) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasSupabaseAdminEnv()) {
      return NextResponse.json({ success: false, error: "Supabase not configured" }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId");

    if (!productId) {
      return NextResponse.json({ success: false, error: "productId is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("catalog_products")
      .select("id, discount_valid_on_purchases")
      .eq("id", productId)
      .single();

    if (error) {
      console.error("Supabase fetch error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, product: data });
  } catch (error) {
    console.error("Discount eligibility fetch error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
