import "server-only";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Saves an uploaded or AI-generated image and returns its public URL.
 * - With R2_* credentials + R2_PUBLIC_URL → stores in Cloudflare R2.
 * - With CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET (unsigned preset) → uploads to Cloudinary (use this on Vercel).
 * - Otherwise → writes to ./.data/uploads and serves it via /api/uploads/[name] (local / single-server only).
 */
export async function saveImage(buf: Buffer, ext = "png", mime = "image/png"): Promise<string> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");
  if (accountId && accessKeyId && secretAccessKey && bucket && publicUrl) {
    const client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
    const key = `inkwell/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: buf, ContentType: mime }));
    return `${publicUrl}/${key}`;
  }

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
