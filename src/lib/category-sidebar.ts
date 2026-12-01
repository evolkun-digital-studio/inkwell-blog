import { z } from "zod";

/** Where a Categories-page sidebar takes its stories from. */
export const SIDEBAR_SOURCES = ["category", "recent", "hot", "viewed", "manual"] as const;
export type SidebarSource = (typeof SIDEBAR_SOURCES)[number];
export const FALLBACK_SOURCES = ["recent", "hot", "viewed", "none"] as const;
export type FallbackSource = (typeof FALLBACK_SOURCES)[number];

export const SOURCE_LABELS: Record<SidebarSource | FallbackSource, string> = {
  category: "Same category", recent: "Recently added", hot: "Hot posts", viewed: "Most viewed", manual: "Manual selection", none: "No fallback",
};

export const CategorySidebarConfig = z.object({
  enabled: z.boolean(),
  heading: z.string().trim().max(60),
  source: z.enum(SIDEBAR_SOURCES),
  postIds: z.array(z.string().max(64)).max(12),
  limit: z.number().int().min(1).max(8),
  fallback: z.enum(FALLBACK_SOURCES),
  crossCategory: z.boolean(),
});
export type CategorySidebarConfig = z.infer<typeof CategorySidebarConfig>;

export const CategorySidebarSettings = z.object({
  global: CategorySidebarConfig,
  overrides: z.record(z.string().max(64), CategorySidebarConfig),
});
export type CategorySidebarSettings = z.infer<typeof CategorySidebarSettings>;

export const DEFAULT_CATEGORY_SIDEBAR: CategorySidebarSettings = {
  global: { enabled: true, heading: "", source: "category", postIds: [], limit: 4, fallback: "recent", crossCategory: true },
  overrides: {},
};

/** The settings a category actually uses: its own override, or the global default. */
export const effectiveSidebar = (s: CategorySidebarSettings, categoryId: string) => s.overrides[categoryId] ?? s.global;
