// Generates a deterministic abstract SVG — used for demo stock results and demo "AI" images when no API keys are set.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const seed = u.searchParams.get("seed") ?? "playsphereworld";
  const w = Math.min(2000, Number(u.searchParams.get("w") ?? 1200));
  const h = Math.min(2000, Number(u.searchParams.get("h") ?? 800));
  let x = 0;
  for (const c of seed) x = (x * 33 + c.charCodeAt(0)) >>> 0;
  const r = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const hue = Math.floor(r() * 360);
  const c1 = `hsl(${hue} 55% 22%)`, c2 = `hsl(${(hue + 40) % 360} 60% 55%)`, c3 = `hsl(${(hue + 180) % 360} 80% 70%)`;
  const shapes = Array.from({ length: 5 }, () =>
    `<circle cx="${Math.floor(r() * w)}" cy="${Math.floor(r() * h)}" r="${Math.floor(60 + r() * Math.min(w, h) / 3)}" fill="${r() > 0.5 ? c3 : c2}" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>${shapes}</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
