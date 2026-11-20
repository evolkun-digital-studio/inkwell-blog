import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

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
  if (src.startsWith("/seed/")) return readFile(path.join(process.cwd(), "public", "seed", path.basename(src))).catch(() => null);
  if (src.startsWith("/api/uploads/")) {
    const name = path.basename(src);
    if (!/^[\w.-]+$/.test(name)) return null;
    return readFile(path.join(process.cwd(), ".data", "uploads", name)).catch(() => null);
  }
  let url: URL;
  try { url = new URL(src); } catch { return null; }
  if (url.protocol !== "https:" || !HOSTS.has(url.hostname)) return null;
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r?.ok || Number(r.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length > MAX_BYTES ? null : buf;
}

export async function GET(req: Request) {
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
