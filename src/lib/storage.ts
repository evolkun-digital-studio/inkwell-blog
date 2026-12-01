import "server-only";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveStorageConfig } from "./runtime-config";

/**
 * Saves an uploaded or AI-generated image and returns its public URL.
 * - With R2_* credentials + R2_PUBLIC_URL → stores in Cloudflare R2.
 * - With CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET (unsigned preset) → uploads to Cloudinary (use this on Vercel).
 * - Otherwise → writes to ./.data/uploads and serves it via /api/uploads/[name] (local / single-server only).
 */
export async function saveImage(buf: Buffer, ext = "png", mime = "image/png"): Promise<string> {
  const storage = resolveStorageConfig();
  if (storage.mode === "r2") {
    const client = new S3Client({
      region: "auto",
      endpoint: `https://${storage.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: storage.accessKeyId, secretAccessKey: storage.secretAccessKey },
    });
    const key = `${storage.prefix}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    await client.send(new PutObjectCommand({ Bucket: storage.bucket, Key: key, Body: buf, ContentType: mime }));
    return `${storage.publicUrl}/${key}`;
  }

  if (storage.mode === "cloudinary") {
    const form = new FormData();
    form.append("file", `data:${mime};base64,${buf.toString("base64")}`);
    form.append("upload_preset", storage.uploadPreset);
    form.append("folder", storage.prefix);
    const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(storage.cloudName)}/image/upload`, { method: "POST", body: form, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error("Cloudinary upload failed.");
    return (await r.json()).secure_url as string;
  }
  const dir = storage.directory;
  await mkdir(/* turbopackIgnore: true */ dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await writeFile(/* turbopackIgnore: true */ path.join(dir, name), buf);
  return `${storage.publicPath}/${name}`;
}
