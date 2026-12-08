import "server-only";

export type StockImage = {
  id: string; source: "unsplash" | "pexels" | "pixabay" | "demo"; thumb: string; full: string;
  width: number; height: number; author: string; authorUrl?: string; pageUrl?: string; alt?: string; downloadLocation?: string; color?: string;
};

type Opts = { q: string; orientation?: string; color?: string; page?: number };

async function unsplash({ q, orientation, color, page = 1 }: Opts): Promise<StockImage[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return [];
  const u = new URL("https://api.unsplash.com/search/photos");
  u.searchParams.set("query", q); u.searchParams.set("per_page", "15"); u.searchParams.set("page", String(page));
  if (orientation && orientation !== "any") u.searchParams.set("orientation", orientation === "square" ? "squarish" : orientation);
  if (color) u.searchParams.set("color", color);
  const r = await fetch(u, { headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" } });
  if (!r.ok) return [];
  const d = await r.json();
  const ref = "?utm_source=playsphereworld&utm_medium=referral";
  return (d.results ?? []).map((p: any) => ({
    id: `unsplash-${p.id}`, source: "unsplash", thumb: p.urls.small, full: p.urls.regular, width: p.width, height: p.height,
    author: p.user?.name, authorUrl: p.user?.links?.html + ref, pageUrl: p.links?.html + ref, alt: p.alt_description,
    downloadLocation: p.links?.download_location, color: p.color,
  }));
}

async function pexels({ q, orientation, color, page = 1 }: Opts): Promise<StockImage[]> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  const u = new URL("https://api.pexels.com/v1/search");
  u.searchParams.set("query", q); u.searchParams.set("per_page", "15"); u.searchParams.set("page", String(page));
  if (orientation && orientation !== "any") u.searchParams.set("orientation", orientation);
  if (color) u.searchParams.set("color", color);
  const r = await fetch(u, { headers: { Authorization: key } });
  if (!r.ok) return [];
  const d = await r.json();
  return (d.photos ?? []).map((p: any) => ({
    id: `pexels-${p.id}`, source: "pexels", thumb: p.src.medium, full: p.src.large2x, width: p.width, height: p.height,
    author: p.photographer, authorUrl: p.photographer_url, pageUrl: p.url, alt: p.alt, color: p.avg_color,
  }));
}

async function pixabay({ q, orientation, color, page = 1 }: Opts): Promise<StockImage[]> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return [];
  const u = new URL("https://pixabay.com/api/");
  u.searchParams.set("key", key); u.searchParams.set("q", q); u.searchParams.set("per_page", "15");
  u.searchParams.set("page", String(page)); u.searchParams.set("image_type", "photo"); u.searchParams.set("safesearch", "true");
  if (orientation === "landscape") u.searchParams.set("orientation", "horizontal");
  if (orientation === "portrait") u.searchParams.set("orientation", "vertical");
  if (color) u.searchParams.set("colors", color);
  const r = await fetch(u);
  if (!r.ok) return [];
  const d = await r.json();
  return (d.hits ?? []).map((p: any) => ({
    id: `pixabay-${p.id}`, source: "pixabay", thumb: p.webformatURL, full: p.largeImageURL, width: p.imageWidth, height: p.imageHeight,
    author: p.user, authorUrl: `https://pixabay.com/users/${p.user}-${p.user_id}/`, pageUrl: p.pageURL, alt: p.tags,
  }));
}

export const hasStockKeys = () => !!(process.env.UNSPLASH_ACCESS_KEY || process.env.PEXELS_API_KEY || process.env.PIXABAY_API_KEY);

export async function searchStock(opts: Opts & { source?: string }): Promise<StockImage[]> {
  const src = opts.source ?? "all";
  const tasks: Promise<StockImage[]>[] = [];
  if (src === "all" || src === "unsplash") tasks.push(unsplash(opts));
  if (src === "all" || src === "pexels") tasks.push(pexels(opts));
  if (src === "all" || src === "pixabay") tasks.push(pixabay(opts));
  const lists = await Promise.all(tasks.map((t) => t.catch(() => [] as StockImage[])));
  // interleave sources so results feel mixed
  const out: StockImage[] = [];
  for (let i = 0; i < 15; i++) lists.forEach((l) => l[i] && out.push(l[i]));
  if (!out.length && !hasStockKeys()) return demoStock(opts.q);
  return out;
}

function demoStock(q: string): StockImage[] {
  return Array.from({ length: 9 }, (_, i) => {
    const url = `/api/images/placeholder?seed=${encodeURIComponent(q + i)}&w=${i % 3 === 1 ? 800 : 1200}&h=${i % 3 === 1 ? 1000 : 800}`;
    return { id: `demo-${i}`, source: "demo" as const, thumb: url, full: url, width: i % 3 === 1 ? 800 : 1200, height: i % 3 === 1 ? 1000 : 800, author: "Demo", alt: q };
  });
}

/** Unsplash API guidelines require triggering the download endpoint when a photo is used. */
export async function trackUnsplashDownload(downloadLocation: string) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key || !downloadLocation.startsWith("https://api.unsplash.com/")) return;
  await fetch(downloadLocation, { headers: { Authorization: `Client-ID ${key}` } }).catch(() => {});
}

const STYLE: Record<string, string> = {
  photo: "photorealistic editorial photograph, natural light, shallow depth of field",
  illustration: "modern editorial illustration, clean lines, limited palette",
  flat: "flat vector illustration, simple shapes, bold colors",
  "3d": "soft 3D render, clay style, studio lighting",
  watercolor: "watercolor painting, soft textures, paper grain",
  minimal: "minimalist composition, lots of negative space, muted colors",
};
const SIZE: Record<string, "1536x1024" | "1024x1024" | "1024x1536"> = { "16:9": "1536x1024", "1:1": "1024x1024", "4:5": "1024x1536" };

export const hasImageKey = () => !!process.env.OPENAI_API_KEY;

/** Generates images with OpenAI gpt-image-1 and returns PNG buffers. */
export async function generateImages(prompt: string, style: string, aspect: string, n: number): Promise<Buffer[]> {
  const OpenAI = (await import("openai")).default;
  const client = new OpenAI();
  const res = await client.images.generate({
    model: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1",
    prompt: `${prompt}. Style: ${STYLE[style] ?? STYLE.photo}. No text, no watermarks, no logos.`,
    size: SIZE[aspect] ?? "1536x1024",
    n,
  });
  return (res.data ?? []).filter((d) => d.b64_json).map((d) => Buffer.from(d.b64_json!, "base64"));
}
