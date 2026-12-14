import { NextResponse } from "next/server";
import { createHash } from "crypto";

export const runtime = "nodejs";

// Public logo upload used by the onboarding form. Sends the file to Cloudinary
// (signed upload, no SDK needed) and returns the hosted URL.
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];

export async function POST(req: Request) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) return NextResponse.json({ error: "Logo upload isn’t set up yet. Please send your logo on WhatsApp." }, { status: 503 });

  let file: FormDataEntryValue | null = null;
  try { file = (await req.formData()).get("file"); } catch {}
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Please upload a PNG, JPG, SVG or WebP image." }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "That file is too big. Max 5MB." }, { status: 400 });

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "bizzone-logos";
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", key);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("signature", signature);

  try {
    const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body, signal: AbortSignal.timeout(30000) });
    const j = await r.json();
    if (!r.ok || !j.secure_url) {
      console.error("Cloudinary upload failed", r.status, j?.error?.message);
      return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ url: j.secure_url as string });
  } catch (e) {
    console.error("Cloudinary upload error", e);
    return NextResponse.json({ error: "Upload failed. Please check your internet and try again." }, { status: 502 });
  }
}
