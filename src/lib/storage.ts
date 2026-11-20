import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Saves an uploaded or AI-generated image and returns its public URL.
 * - With CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET (unsigned preset) → uploads to Cloudinary (use this on Vercel).
 * - Otherwise → writes to ./.data/uploads and serves it via /api/uploads/[name] (local / single-server only).
 */
export async function saveImage(buf: Buffer, ext = "png", mime = "image/png"): Promise<string> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET;
  if (cloud && preset) {
    const form = new FormData();
    form.append("file", `data:${mime};base64,${buf.toString("base64")}`);
    form.append("upload_preset", preset);
    form.append("folder", "inkwell");
    const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form });
    if (!r.ok) throw new Error(`Cloudinary upload failed: ${await r.text()}`);
    return (await r.json()).secure_url as string;
  }
  const dir = path.join(process.cwd(), ".data", "uploads");
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await writeFile(path.join(dir, name), buf);
  return `/api/uploads/${name}`;
}
