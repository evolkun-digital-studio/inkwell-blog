import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getFeed } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";

/** GET /api/feed?locale=en&tab=foryou|featured&cursor=… — one page of the home feed (infinite scroll). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const locale = sp.get("locale") ?? "";
  if (!hasLocale(routing.locales, locale)) return Response.json({ error: "Unknown locale" }, { status: 400 });
  const tab = sp.get("tab") === "featured" ? "featured" : "foryou";
  const data = await getFeed(locale, tab, { cursor: sp.get("cursor"), visitorId: await getVisitorId() });
  return Response.json(data);
}
