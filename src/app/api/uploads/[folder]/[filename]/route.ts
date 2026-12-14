import { uploads } from "@/lib/mongodb";
import { isFolder, SAFE_NAME } from "@/lib/uploads";

export const runtime = "nodejs";

// Serves a file stored in MongoDB: /api/uploads/<folder>/<filename>
export async function GET(_req: Request, { params }: { params: Promise<{ folder: string; filename: string }> }) {
  const { folder, filename } = await params;
  // Whitelisted folder + strict filename pattern: no "..", no slashes, no odd characters.
  if (!isFolder(folder) || !SAFE_NAME.test(filename)) return new Response("Not found", { status: 404 });

  let doc;
  try {
    doc = await (await uploads()).findOne({ folder, filename }, { projection: { data: 1, mimeType: 1, size: 1 } });
  } catch (e) {
    console.error("upload read failed", e);
    return new Response("Server error", { status: 500 });
  }
  if (!doc?.data) return new Response("Not found", { status: 404 });

  const bytes: Buffer = Buffer.from(doc.data.buffer ?? doc.data);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": String(doc.mimeType),
      "Content-Length": String(bytes.length),
      // Filenames are unique and never reused, so the file can be cached for a year.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // SVGs can hold scripts: never let one run when opened directly.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
