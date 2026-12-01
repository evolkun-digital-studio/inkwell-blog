import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import sharp from "sharp";

export type ImageType = { ext: "jpg" | "png" | "webp" | "gif"; mime: "image/jpeg" | "image/png" | "image/webp" | "image/gif" };
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const MAX_IMAGE_EDGE = 10_000;

export function detectImageType(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (buf.length >= 6 && ["GIF87a", "GIF89a"].includes(buf.toString("ascii", 0, 6))) return { ext: "gif", mime: "image/gif" };
  return null;
}

export function isPrivateAddress(address: string) {
  const ip = address.toLowerCase().split("%")[0];
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  if (isIP(ip) === 6) return ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb") || ip.startsWith("::ffff:127.") || ip.startsWith("::ffff:10.") || ip.startsWith("::ffff:192.168.");
  return false;
}

export function validateRemoteImageUrl(input: string, allowedHosts: Set<string>) {
  let url: URL;
  try { url = new URL(input); } catch { throw new Error("Remote image URL is invalid."); }
  if (url.protocol !== "https:") throw new Error("Remote images must use https.");
  if (url.username || url.password) throw new Error("Remote image URLs cannot contain credentials.");
  if (!allowedHosts.has(url.hostname.toLowerCase())) throw new Error("Remote image host is not allowed.");
  if (isIP(url.hostname) && isPrivateAddress(url.hostname)) throw new Error("Private network image addresses are not allowed.");
  return url;
}

export async function assertPublicRemoteHost(url: URL) {
  const addresses = isIP(url.hostname) ? [{ address: url.hostname }] : await lookup(url.hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error("Remote image resolved to a private network address.");
}

export async function normalizeUploadedImage(buf: Buffer) {
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) throw new Error("Image exceeds the 8 MB limit.");
  const type = detectImageType(buf);
  if (!type) throw new Error("Image signature is not a supported JPG, PNG, WEBP or GIF.");
  const image = sharp(buf, { limitInputPixels: MAX_IMAGE_PIXELS, animated: type.ext === "gif" });
  const metadata = await image.metadata();
  const width = metadata.width ?? 0, height = metadata.height ?? 0;
  const pages = metadata.pages ?? 1;
  if (!width || !height || width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height * pages > MAX_IMAGE_PIXELS) throw new Error("Image dimensions are too large.");
  const output = type.ext === "jpg"
    ? await image.rotate().jpeg({ quality: 88, mozjpeg: true }).toBuffer()
    : type.ext === "png" ? await image.rotate().png({ compressionLevel: 9 }).toBuffer()
      : type.ext === "gif" ? await image.rotate().gif({ effort: 4 }).toBuffer()
        : await image.rotate().webp({ quality: 88 }).toBuffer();
  return { buffer: output, ...type, width, height };
}
