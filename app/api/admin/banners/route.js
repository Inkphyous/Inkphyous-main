import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getAuthorizedAdminEmail } from "@/lib/firebase/serverAdminAuth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, error: "Supabase not configured." }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("banners")
      .select("*")
      .eq("id", 1)
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("Supabase GET banner error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // Default configuration if table is empty or row doesn't exist
    const bannerData = data
      ? {
          ...data,
          is_active: data.content?.enabled !== false,
        }
      : {
          id: 1,
          template_type: "discount",
          is_active: true,
          content: {
            enabled: true,
            percentage: "15%",
            subtitle: "OFF",
            line1: "ON FIRST",
            line2: "ORDER",
          },
        };

    return NextResponse.json({ success: true, banner: bannerData });
  } catch (error) {
    console.error("GET Banners Error:", error);
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const email = await getAuthorizedAdminEmail(request);
    if (!email) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { template_type, content, enabled } = body;

    if (!template_type || !content) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }

    const isEnabled =
      typeof enabled === "boolean"
        ? enabled
        : typeof content?.enabled === "boolean"
          ? content.enabled
          : true;

    const nextContent = { ...content, enabled: isEnabled };

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, error: "Supabase not configured." }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("banners")
      .upsert({ id: 1, template_type, content: nextContent })
      .select()
      .single();

    if (error) {
      console.error("Supabase UPSERT banner error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      banner: { ...data, is_active: data?.content?.enabled !== false },
    });
  } catch (error) {
    console.error("POST Banners Error:", error);
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 });
  }
}
