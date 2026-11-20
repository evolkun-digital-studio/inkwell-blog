export type Lang = "en" | "nl" | "fr";

export type Draft = {
  id?: string;
  title: string;
  subtitle: string;
  content: string;
  coverImage: string | null;
  coverAlt: string;
  coverCredit: string | null;
  locale: Lang;
  translationGroupId: string | null;
  contentType: string;
  categoryId: string | null;
  tags: string[];
  byline: string;
  isFeatured: boolean;
  isStaffPick: boolean;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  slug: string;
  publicationId: string | null;
  publishedAt: string | null; // yyyy-mm-dd display date
  scheduledAt: string | null; // ISO
  status: string;
  authorUsername: string;
  updatedAt: string | null;
};

export type PlagMatch = { sentence: string; source: string; url?: string; similarity: number; internal?: boolean };
export type PlagResult = { score: number; matches: PlagMatch[]; provider: string; words: number; threshold: number };

export type PickedImage = { url: string; alt: string; caption?: string; credit?: string; creditHtml?: string };

/** Category option for the editor's searchable select. */
export type CategoryOption = { id: string; name: string; slug: string };

export const LANG_LABEL: Record<Lang, string> = { en: "English", nl: "Nederlands", fr: "Français" };
