import { NextResponse } from "next/server";
import path from "node:path";
import { getSupabaseAdmin, hasSupabaseAdminEnv } from "@/lib/supabase/server";
import { getAuthorizedAdminEmail } from "@/lib/firebase/serverAdminAuth";

function jsonError(message, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function sanitizeSegment(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request) {
  if (!hasSupabaseAdminEnv()) return jsonError("Supabase env vars are not configured.", 500);

  const adminEmail = await getAuthorizedAdminEmail(request);
  if (!adminEmail) return jsonError("Unauthorized", 401);

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folder = formData.get("folder") || "admin/uploads";
    if (!file || typeof file === "string") return jsonError("file is required.");

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const rawExt = path.extname(file.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const safeExt = rawExt ? `.${rawExt}` : ".webp";
    const baseName = sanitizeSegment(path.basename(file.name || "image", path.extname(file.name || ""))) || "image";
    const safeName = `${Date.now()}-${baseName}${safeExt}`;
    const safeFolder =
      String(folder)
        .split("/")
        .map((segment) => sanitizeSegment(segment))
        .filter(Boolean)
        .join("/") || "admin/uploads";
    const storagePath = `${safeFolder}/${safeName}`;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "product-images";

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage.from(bucket).upload(storagePath, fileBuffer, {
      contentType: file.type || "application/octet-stream",
      upsert: true,
      cacheControl: "3600",
    });
    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return NextResponse.json({
      success: true,
      uploadedBy: adminEmail,
      url: data.publicUrl,
      path: storagePath,
    });
  } catch (error) {
    return jsonError(error.message || "Failed to upload file.", 500);
  }
}

export async function DELETE(request) {
  if (!hasSupabaseAdminEnv()) return jsonError("Supabase env vars are not configured.", 500);
  const adminEmail = await getAuthorizedAdminEmail(request);
  if (!adminEmail) return jsonError("Unauthorized", 401);

  try {
    const { urls } = await request.json();
    if (!urls || !Array.isArray(urls)) return jsonError("urls array is required.", 400);

    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "product-images";
    const supabase = getSupabaseAdmin();
    
    const paths = urls.map(url => {
      try {
        const urlObj = new URL(url);
        const prefix = `/storage/v1/object/public/${bucket}/`;
        if (urlObj.pathname.includes(prefix)) {
          return urlObj.pathname.split(prefix)[1];
        }
        return null;
      } catch (e) { return null; }
    }).filter(Boolean);

    if (paths.length > 0) {
      const { error } = await supabase.storage.from(bucket).remove(paths);
      if (error) throw new Error(error.message);
    }

    return NextResponse.json({ success: true, deleted: paths.length });
  } catch (error) {
    return jsonError(error.message || "Failed to delete files.", 500);
  }
}
