/** Map embeds allowed on the contact page (an iframe src must come from one of these). */
const MAP_HOSTS = ["www.google.com", "maps.google.com", "www.openstreetmap.org", "embed.apple.com"];

/** Returns the URL if it's an https embed from a known map provider, otherwise null. Accepts a pasted <iframe> too. */
export function safeMapEmbed(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = /src="([^"]+)"/i.exec(input)?.[1] ?? input.trim();
  try {
    const u = new URL(raw.replace(/&amp;/g, "&"));
    if (u.protocol !== "https:" || !MAP_HOSTS.includes(u.hostname)) return null;
    if (u.hostname.endsWith("google.com") && !u.pathname.startsWith("/maps")) return null;
    return u.toString();
  } catch {
    return null;
  }
}
