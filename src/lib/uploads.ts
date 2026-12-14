import { createHash, randomBytes } from "crypto";

// Shared rules for files stored in MongoDB and served from /api/uploads/<folder>/<filename>.
export const UPLOAD_FOLDERS = ["logos"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

// Vercel caps a request body at ~4.5MB, so stay under it.
export const MAX_UPLOAD = 4 * 1024 * 1024;

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,80}\.(png|jpg|webp|svg)$/;

export const isFolder = (f: string): f is UploadFolder => (UPLOAD_FOLDERS as readonly string[]).includes(f);

export function newFilename(mime: string) {
  return `${Date.now().toString(36)}-${randomBytes(8).toString("hex")}.${IMAGE_TYPES[mime]}`;
}

// The uploader gets a one-time key so only they can remove their own file.
export const newDeleteKey = () => randomBytes(16).toString("hex");
export const hashKey = (k: string) => createHash("sha256").update(k).digest("hex");

export const uploadUrl = (folder: UploadFolder, filename: string) => `/api/uploads/${folder}/${filename}`;

// Accepts only URLs this app produced, e.g. /api/uploads/logos/abc-123.png
export function parseUploadUrl(u: unknown): string {
  const s = typeof u === "string" ? u.trim() : "";
  const m = s.match(/^\/api\/uploads\/([a-z]+)\/([^/]+)$/);
  return m && isFolder(m[1]) && SAFE_NAME.test(m[2]) ? s : "";
}
