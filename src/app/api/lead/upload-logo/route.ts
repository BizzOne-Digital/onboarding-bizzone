import { NextResponse } from "next/server";
import { Binary } from "mongodb";
import { uploads } from "@/lib/mongodb";
import { hashKey, IMAGE_TYPES, MAX_UPLOAD, newDeleteKey, newFilename, SAFE_NAME, uploadUrl } from "@/lib/uploads";

export const runtime = "nodejs";

// Public logo upload used by the onboarding form. The file is stored in MongoDB
// (collection "uploads") and served from /api/uploads/logos/<filename>.
const FOLDER = "logos" as const;

export async function POST(req: Request) {
  let file: FormDataEntryValue | null = null;
  try { file = (await req.formData()).get("file"); } catch {}
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (!IMAGE_TYPES[file.type]) return NextResponse.json({ error: "Please upload a PNG, JPG, SVG or WebP image." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "That file is empty." }, { status: 400 });
  if (file.size > MAX_UPLOAD) return NextResponse.json({ error: "That file is too big. Max 4MB." }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer());
  const filename = newFilename(file.type);
  const key = newDeleteKey();
  const now = new Date().toISOString();

  try {
    await (await uploads()).insertOne({
      folder: FOLDER, filename, mimeType: file.type, size: file.size,
      data: new Binary(data), delete_key_hash: hashKey(key),
      created_at: now, updated_at: now,
    });
  } catch (e) {
    console.error("upload insert failed", e);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ success: true, url: uploadUrl(FOLDER, filename), filename, size: file.size, folder: FOLDER, key });
}

// Remove / replace: the form sends back the key it got at upload time.
export async function DELETE(req: Request) {
  let b: { filename?: string; key?: string } = {};
  try { b = await req.json(); } catch {}
  const filename = String(b.filename || "");
  const key = String(b.key || "");
  if (!SAFE_NAME.test(filename) || !key) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    await (await uploads()).deleteOne({ folder: FOLDER, filename, delete_key_hash: hashKey(key) });
  } catch (e) {
    console.error("upload delete failed", e);
  }
  return NextResponse.json({ success: true });
}
