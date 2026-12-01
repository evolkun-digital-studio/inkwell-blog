import "server-only";
import { getDb } from "@/db";
import { DEFAULT_CATEGORY_SIDEBAR, type CategorySidebarSettings } from "./category-sidebar";

export type SidebarSection = { enabled: boolean; heading: string; postIds: string[]; autoFill: boolean };
export type ArticleSidebarSettings = { enabled: boolean; perList: number; hot: SidebarSection; recent: SidebarSection; viewed: SidebarSection };

export type SiteSettings = {
  articleSidebar: ArticleSidebarSettings;
  categorySidebar: CategorySidebarSettings;
  plagiarismMin: number;
  siteTagline: string;
  homepageShowcase: { postIds: string[]; autoplay: boolean; interval: number };
  topBlogs: { postIds: string[]; enabled: boolean; heading: string };
  moreStories: { postIds: string[]; enabled: boolean; heading: string; initialVisible: number; showSearch: boolean; showSort: boolean; showDueToday: boolean; dueDates: Record<string, string>; descriptions: Record<string, string> };
  comments: { guestsAllowed: boolean; approveNewGuests: boolean };
};

const SECTION: SidebarSection = { enabled: true, heading: "", postIds: [], autoFill: true };

const DEFAULTS: SiteSettings = {
  categorySidebar: DEFAULT_CATEGORY_SIDEBAR,
  articleSidebar: { enabled: true, perList: 4, hot: SECTION, recent: SECTION, viewed: SECTION },
  plagiarismMin: Number(process.env.PLAGIARISM_MIN_SCORE ?? 85),
  siteTagline: "Where good ideas find you",
  homepageShowcase: { postIds: [], autoplay: true, interval: 3000 },
  topBlogs: { postIds: [], enabled: true, heading: "Top Blogs" },
  moreStories: { postIds: [], enabled: true, heading: "More stories", initialVisible: 5, showSearch: true, showSort: true, showDueToday: true, dueDates: {}, descriptions: {} },
  comments: { guestsAllowed: true, approveNewGuests: true },
};

export async function getSettings(): Promise<SiteSettings> {
  const db = await getDb();
  const rows = await db.settings.find().toArray();
  const s: Record<string, unknown> = { ...DEFAULTS };
  for (const r of rows) {
    if (!(r._id in DEFAULTS)) continue;
    try { s[r._id] = JSON.parse(r.value); } catch { s[r._id] = r.value; }
  }
  return s as SiteSettings;
}

export async function saveSettings(patch: Partial<SiteSettings>) {
  const db = await getDb();
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in DEFAULTS)) continue;
    await db.settings.updateOne({ _id: key }, { $set: { value: JSON.stringify(value) } }, { upsert: true });
  }
}
