import crypto from "node:crypto";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { detectImageMimeFromMagicBytes } from "@/lib/telegramPaymentBot";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "admin-upload", limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const auth = await requireAdminApi(PERMISSIONS.menu);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "dishes").replace(/[^a-z0-9-_]/gi, "") || "dishes";

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ ok: false, error: "Image file required." }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: "Max file size is 10MB." }, { status: 413 });
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageMimeFromMagicBytes(inputBuffer);
    if (!detected) {
      return NextResponse.json(
        { ok: false, error: "Invalid image. Upload JPG, PNG, or WEBP." },
        { status: 400 }
      );
    }

    // Automatically optimize uploaded dish/gallery photos to 4:3 WebP
    const webpBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(1200, 900, { fit: "cover", position: "center" })
      .webp({ quality: 84 })
      .toBuffer();

    const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
    const storagePath = `${folder}/${safeName}`;
    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Storage unavailable." }, { status: 503 });
    }

    const { error: uploadErr } = await admin.storage
      .from("food-images")
      .upload(storagePath, webpBuffer, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { ok: false, error: safePublicError(uploadErr, "Failed to upload image.") },
        { status: 500 }
      );
    }

    const { data: pub } = admin.storage.from("food-images").getPublicUrl(storagePath);

    return NextResponse.json({
      ok: true,
      url: pub.publicUrl,
      storagePath,
      sizeBytes: webpBuffer.length,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Upload failed.") },
      { status: 500 }
    );
  }
}
