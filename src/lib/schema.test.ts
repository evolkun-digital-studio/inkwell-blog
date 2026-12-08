import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aboutPage, breadcrumbList, collectionPage, contactPage, graph, imageVariants, newsArticle, newsMediaOrganization,
  serializeJsonLd, truncateHeadline, webSite, type Site,
} from "./schema";

const site: Site = { url: "https://example.com", name: "PlaySphereWorld", logo: "/logo.png" };

const article = () => newsArticle(site, {
  url: "https://example.com/en/blog/hello", headline: "Hello world", description: "A short summary.",
  image: "/seed/cover-1.svg", datePublished: new Date("2026-11-17T09:00:00Z"), dateModified: new Date("2026-11-18T10:00:00Z"),
  authorName: "Leila", authorUrl: "https://example.com/en/@admin", section: "Health", keywords: ["food", "health"], locale: "en",
});

test("NewsArticle has every property Google's article rich result reads", () => {
  const a = article();
  assert.equal(a["@type"], "NewsArticle");
  for (const key of ["headline", "description", "image", "datePublished", "dateModified", "author", "publisher", "mainEntityOfPage", "articleSection", "keywords", "inLanguage", "isAccessibleForFree", "speakable"]) {
    assert.ok(key in a, `missing ${key}`);
  }
  assert.equal(a.isAccessibleForFree, true);
  assert.equal(a.inLanguage, "en");
  assert.equal(a.articleSection, "Health");
  assert.equal(a.keywords, "food, health");
  assert.equal(a.datePublished, "2026-11-17T09:00:00.000Z");
  assert.deepEqual(a.mainEntityOfPage, { "@type": "WebPage", "@id": "https://example.com/en/blog/hello" });
});

test("author is a Person with name and url", () => {
  const [author] = article().author as { "@type": string; name: string; url: string }[];
  assert.deepEqual(author, { "@type": "Person", name: "Leila", url: "https://example.com/en/@admin" });
});

test("publisher is a NewsMediaOrganization with an ImageObject logo", () => {
  const p = article().publisher as Record<string, any>;
  assert.equal(p["@type"], "NewsMediaOrganization");
  assert.equal(p.name, "PlaySphereWorld");
  assert.equal(p.url, "https://example.com");
  assert.equal(p.logo["@type"], "ImageObject");
  assert.equal(p.logo.url, "https://example.com/logo.png");
});

test("image is an array of three absolute URLs (1:1, 4:3, 16:9)", () => {
  const imgs = article().image as string[];
  assert.equal(imgs.length, 3);
  for (const u of imgs) assert.match(u, /^https:\/\/example\.com\/api\/images\/crop\?src=%2Fseed%2Fcover-1\.svg&ar=\d+x\d+$/);
  assert.deepEqual(imgs.map((u) => new URL(u).searchParams.get("ar")), ["1x1", "4x3", "16x9"]);
});

test("CDN images are cropped on the CDN", () => {
  const u = imageVariants("https://images.unsplash.com/photo-1?ixid=abc", site.url);
  assert.deepEqual(u.map((x) => new URL(x).searchParams.get("h")), ["1200", "900", "675"]);
  const c = imageVariants("https://res.cloudinary.com/demo/image/upload/v1/playsphereworld/a.png", site.url);
  assert.match(c[2], /\/upload\/c_fill,g_auto,w_1200,h_675\/v1\//);
});

test("headline is capped at 110 characters", () => {
  const long = "word ".repeat(60);
  const h = truncateHeadline(long);
  assert.ok(h.length <= 110, `length ${h.length}`);
  assert.ok(h.endsWith("…"));
  assert.equal(truncateHeadline("Short title"), "Short title");
  const a = newsArticle(site, { ...{ url: "https://example.com/x", description: "", image: null, datePublished: null, dateModified: new Date(), authorName: "A", authorUrl: "https://example.com/a", locale: "fr" }, headline: long });
  assert.ok((a.headline as string).length <= 110);
});

test("speakable points at the title and summary", () => {
  const s = article().speakable as { "@type": string; cssSelector: string[] };
  assert.equal(s["@type"], "SpeakableSpecification");
  assert.deepEqual(s.cssSelector, ["[data-speakable='title']", "[data-speakable='summary']"]);
});

test("WebSite has a SearchAction to /{locale}/search?q=", () => {
  const w = webSite(site, "nl") as Record<string, any>;
  assert.equal(w["@type"], "WebSite");
  assert.equal(w.potentialAction["@type"], "SearchAction");
  assert.equal(w.potentialAction.target.urlTemplate, "https://example.com/nl/search?q={search_term_string}");
  assert.equal(w.potentialAction["query-input"], "required name=search_term_string");
  assert.equal(w.publisher["@id"], newsMediaOrganization(site)["@id"]);
});

test("BreadcrumbList numbers items from 1 and leaves the last one without a link", () => {
  const b = breadcrumbList([{ name: "Home", url: "https://example.com/en" }, { name: "News", url: "https://example.com/en/news" }, { name: "Story" }]) as Record<string, any>;
  assert.equal(b["@type"], "BreadcrumbList");
  assert.deepEqual(b.itemListElement.map((i: any) => i.position), [1, 2, 3]);
  assert.equal(b.itemListElement[2].item, undefined);
});

test("CollectionPage wraps an ItemList", () => {
  const c = collectionPage(site, { url: "https://example.com/en/news", name: "News", description: "Latest", locale: "en", items: [{ url: "https://example.com/a", name: "A" }] }) as Record<string, any>;
  assert.equal(c["@type"], "CollectionPage");
  assert.equal(c.mainEntity["@type"], "ItemList");
  assert.equal(c.mainEntity.numberOfItems, 1);
  assert.equal(c.mainEntity.itemListElement[0].position, 1);
});

test("ContactPage and AboutPage reference the organization", () => {
  const c = contactPage(site, { url: "https://example.com/en/contact", name: "Contact", description: "", locale: "en", email: "hi@example.com" }) as Record<string, any>;
  assert.equal(c["@type"], "ContactPage");
  assert.equal(c.about.contactPoint.email, "hi@example.com");
  assert.equal((aboutPage(site, { url: "u", name: "About", description: "", locale: "en" }) as Record<string, any>)["@type"], "AboutPage");
});

test("graph + serializer produce valid JSON that can't break out of a script tag", () => {
  const out = serializeJsonLd(graph(article(), null, breadcrumbList([{ name: "</script><b>" }])));
  assert.ok(!out.includes("</script>"));
  const parsed = JSON.parse(out);
  assert.equal(parsed["@context"], "https://schema.org");
  assert.equal(parsed["@graph"].length, 2);
});
