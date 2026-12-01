import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { assertPublicRemoteHost, detectImageType, validateRemoteImageUrl } from "@/lib/image-security";
import { resolveStorageConfig } from "@/lib/runtime-config";
import { getDb } from "@/db";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

/**
 * GET /api/images/crop?src=/seed/cover-1.svg&ar=16x9
 * Crops an article image to 1:1, 4:3 or 16:9 for structured data (Google wants all three).
 * Only local images (/seed/*, /api/uploads/*) and the same remote hosts next.config allows are accepted,
 * so this can't be used to fetch arbitrary URLs.
 */
const RATIOS: Record<string, [number, number]> = { "1x1": [1, 1], "4x3": [4, 3], "16x9": [16, 9] };
const HOSTS = new Set(["images.unsplash.com", "plus.unsplash.com", "images.pexels.com", "pixabay.com", "cdn.pixabay.com", "res.cloudinary.com"]);
const MAX_BYTES = 15 * 1024 * 1024;
const WIDTH = 1200;

async function load(src: string): Promise<Buffer | null> {
  if (/^\/seed\/[\w.-]+$/.test(src)) return readFile(path.join(process.cwd(), "public", "seed", path.basename(src))).catch(() => null);
  if (src.startsWith("/api/uploads/")) {
    const name = path.basename(src);
    if (src !== `/api/uploads/${name}` || !/^[\w.-]+$/.test(name)) return null;
    const storage = resolveStorageConfig();
    if (storage.mode !== "local" && storage.mode !== "filesystem") return null;
    return readFile(/* turbopackIgnore: true */ path.join(storage.directory, name)).catch(() => null);
  }
  const hosts = new Set(HOSTS);
  try { if (process.env.R2_PUBLIC_URL) hosts.add(new URL(process.env.R2_PUBLIC_URL).hostname); } catch { return null; }
  let url: URL;
  try { url = validateRemoteImageUrl(src, hosts); await assertPublicRemoteHost(url); } catch { return null; }
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r?.ok || Number(r.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length > MAX_BYTES || !detectImageType(buf) ? null : buf;
}

export async function GET(req: Request) {
  const rate = await consumeDbRateLimit(await getDb(), { namespace: "image-crop", actors: [requestActor(req)], limit: 120, windowMs: 60_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter);
  const sp = new URL(req.url).searchParams;
  const src = sp.get("src") ?? "";
  const ratio = RATIOS[sp.get("ar") ?? ""];
  if (!src || !ratio) return new Response("Bad request", { status: 400 });
  const input = await load(src);
  if (!input) return new Response("Not found", { status: 404 });
  try {
    const out = await sharp(input, { density: 200, limitInputPixels: 60_000_000 })
      .resize(WIDTH, Math.round((WIDTH * ratio[1]) / ratio[0]), { fit: "cover", position: sharp.strategy.attention })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Unsupported image", { status: 415 });
  }
}
