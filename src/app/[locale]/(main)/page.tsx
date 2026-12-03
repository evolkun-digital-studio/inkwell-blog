import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { PostCard, postHref } from "@/components/posts/cards";
import { ArrowLink, Section, SectionHead } from "@/components/site/section";
import { FeaturedShowcase } from "@/components/posts/editorial";
import { HeroSlideshow } from "@/components/posts/hero-slideshow";
import { MoreStories } from "@/components/posts/more-stories";
import { EmptyState } from "@/components/ui/empty-state";
import { getHomeData, type FeedPost } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { getVisitorId } from "@/lib/visitor";
import { SITE_NAME } from "@/lib/config";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return pageMetadata({ locale, path: "/", title: `${SITE_NAME} – ${t("heroTitle1")} ${t("heroTitle2")}`, absoluteTitle: true, description: t("metaDescription") });
}

const time = (p: FeedPost) => (p.publishedAt ? new Date(p.publishedAt).getTime() : 0);

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("home"), getSettings()]);
  const data = await getHomeData(locale, await getVisitorId(), settings.homepageShowcase.postIds, settings.topBlogs.postIds, settings.moreStories.postIds);
  const { hero: featured, news, blog, showcase, topBlogs: configuredTopBlogs, moreStories: configuredMoreStories, categories } = data;

  // Each story appears once: lead (under the hero) → latest news → featured block → blog.
  const all = [...news, ...blog].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i).sort((a, b) => time(b) - time(a));
  const lead = all.find((p) => p.coverImage && p.id !== featured?.id) ?? featured;
  const used = new Set([lead?.id, featured?.id].filter(Boolean) as string[]);
  const latest = news.filter((p) => !used.has(p.id)).slice(0, 4);
  latest.forEach((p) => used.add(p.id));
  const fromBlog = blog.filter((p) => !used.has(p.id));
  const blogItems = fromBlog.slice(0, fromBlog.length >= 6 ? 6 : 3);
  const chips = categories.filter((c) => c.count > 0);
  const topBlogMap = new Map([...configuredTopBlogs, ...blog].map((post) => [post.id, post]));
  const topBlogs = [...settings.topBlogs.postIds.map((id) => topBlogMap.get(id)).filter((post): post is FeedPost => !!post), ...blog]
    .filter((post, index, all) => all.findIndex((item) => item.id === post.id) === index).slice(0, 3);
  const empty = !lead && !news.length && !blog.length;

  return (
    <>
      {/* ── Hero: plain, centred ── */}
      <section aria-labelledby="hero-title" className="mx-auto w-full max-w-page px-5 pb-20 pt-3 sm:px-6 md:pb-32 md:pt-12 lg:px-8">
        <div className="hero-layout flex flex-col">
        <div className="hero-copy order-2 mx-auto mt-8 flex max-w-4xl flex-col items-center text-center md:order-none md:mt-0">
          <h1 id="hero-title" className="mt-0 whitespace-normal text-[46px] leading-[0.98] tracking-[-0.045em] text-ink [font-family:Georgia,ui-serif,serif] sm:text-[60px] md:text-[70px] lg:whitespace-nowrap lg:text-[80px]">
            <span className="font-normal">{t("heroTitle1")} </span><em className="font-normal italic">{t("heroTitle2")}</em>
          </h1>
          <p className="t-body mt-7 max-w-xl text-ink-soft">{t("heroSubtitle")}</p>
        </div>

        <HeroSlideshow slides={(() => {
          const byId = new Map([...showcase, ...blog, lead].filter(Boolean).map((post) => [post!.id, post!]));
          const selected = settings.homepageShowcase.postIds.map((id) => byId.get(id)).filter((post): post is FeedPost => !!post && !!post.coverImage);
          const fallback = [lead, ...blog].filter((post): post is FeedPost => !!post && ["journal", "guide", "case-study"].includes(post.contentType) && !!post.coverImage);
          return [...new Map([...selected, ...fallback].map((post) => [post.id, post])).values()].slice(0, 5).map((post) => ({ ...post, publishedAt: post.publishedAt?.toISOString() ?? null }));
        })()} interval={settings.homepageShowcase.interval} autoplay={settings.homepageShowcase.autoplay} />

        {settings.moreStories.enabled && <MoreStories posts={[...configuredMoreStories, ...news, ...blog].filter((post, index, all) => all.findIndex((item) => item.id === post.id) === index).map((post) => ({ ...post, publishedAt: post.publishedAt?.toISOString() ?? null }))} heading={settings.moreStories.heading || t("moreStories")} initialVisible={settings.moreStories.initialVisible} showSearch={settings.moreStories.showSearch} showSort={settings.moreStories.showSort} showDueToday={settings.moreStories.showDueToday} dueDates={settings.moreStories.dueDates} descriptions={settings.moreStories.descriptions} />}

        </div>

      </section>

      {empty && <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 lg:px-8"><EmptyState title={t("emptyTitle")} text={t("emptyText")} /></div>}

      {/* ── Latest news: 3 columns, the first card spans two ── */}
      {news.length > 0 && <div className="mx-auto mt-8 max-w-page px-5 sm:px-6 lg:px-8"><FeaturedShowcase posts={news.slice(0, 2)} ariaLabel={t("newsTitle")} compactCards /></div>}

      {settings.topBlogs.enabled && topBlogs.length > 0 && (
        <Section aria-labelledby="top-blogs-title" className="pt-8 md:pt-10">
          <SectionHead id="top-blogs-title" title={settings.topBlogs.heading || "Top Blogs"} action={<ArrowLink href="/blog">{t("allPosts")}</ArrowLink>} />
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {topBlogs.map((post) => <li key={post.id} className="h-full"><PostCard post={post} /></li>)}
          </ul>
        </Section>
      )}

      {/* ── From the blog: snap list on phones, 3 columns on desktop ── */}
      {false && blogItems.length > 0 && (
        <Section aria-labelledby="blog-title" className="border-t border-line">
          <SectionHead id="blog-title" title={t("blogTitle")} action={<ArrowLink href="/blog">{t("allPosts")}</ArrowLink>} />
          <ul className="no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {blogItems.map((p) => (
              <li key={p.id} className="w-[82%] shrink-0 snap-start sm:w-auto"><PostCard post={p} /></li>
            ))}
          </ul>
        </Section>
      )}

      {/* ── Categories: chips ── */}
      {false && chips.length > 0 && (
        <Section aria-labelledby="topics-title" className="border-t border-line">
          <SectionHead id="topics-title" title={t("categoriesTitle")} action={<ArrowLink href="/categories">{t("allCategories")}</ArrowLink>} />
          <ul className="mt-10 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="chip">
                  {c.name}<span className="ml-2 text-ink-soft">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!blogItems.length && !news.length && !empty && (
        <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 lg:px-8"><Link href="/blog" className="link-arrow">{t("allPosts")} <ArrowRight size={16} strokeWidth={1.5} aria-hidden /></Link></div>
      )}
      {/* the newsletter panel and the footer come from the layout */}
    </>
  );
}
