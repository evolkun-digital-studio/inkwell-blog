/**
 * MongoDB document types. Every document uses a string UUID as `_id`;
 * helpers in ./index.ts expose it as `id` to the rest of the app.
 */

/** Staff account (admin or sub-admin). Visitors never sign in. */
export type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string | null;
  avatar: string | null;
  bio: string | null;
  role: string; // admin | subadmin
  createdAt: Date;
};

export type Session = { id: string; userId: string; expiresAt: Date };

export type Publication = { id: string; name: string; slug: string; description: string | null; color: string };

export type Post = {
  id: string;
  title: string;
  subtitle: string | null;
  slug: string;
  content: string;
  coverImage: string | null;
  coverAlt: string | null;
  coverCredit: string | null;
  locale: string;
  translationGroupId: string | null;
  status: string; // draft | scheduled | published | unpublished
  contentType: string;
  /** Category document id (see `categories`). Replaced the old free-text `category` field. */
  categoryId: string | null;
  byline: string | null;
  isFeatured: boolean;
  isStaffPick: boolean;
  originalityScore: number | null;
  readingTime: number;
  metaTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  tags: string; // comma separated
  views: number;
  likes: number;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  deletedAt: Date | null;
  commentsEnabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  publicationId: string | null;
};

/** Anonymous like: one per visitor cookie (playsphereworld_vid) per post. */
export type Like = { id: string; visitorId: string; postId: string; createdAt: Date };
export type Comment = {
  id: string;
  postId: string;
  parentId: string | null;
  author: { userId: string | null; name: string; avatar: string | null; isGuest: boolean; isPostAuthor?: boolean };
  emailHash: string | null;
  text: string;
  status: "visible" | "pending" | "hidden";
  likes: number;
  ipHash: string;
  userAgent: string;
  language: string;
  createdAt: Date;
  updatedAt: Date;
  editedAt: Date | null;
  reported: boolean;
  reportedAt?: Date | null;
  hiddenByParent?: boolean;
};
export type CommentLike = { id: string; commentId: string; actorId: string; createdAt: Date };
export type CommentRateLimit = { id: string; count: number; expiresAt: Date };
export type RateLimit = { id: string; count: number; expiresAt: Date };
export type Highlight = { id: string; text: string; visitorId: string; postId: string };
export type Revision = { id: string; postId: string; title: string; subtitle: string | null; content: string; note: string | null; userId: string | null; createdAt: Date };
export type Activity = { id: string; userId: string | null; action: string; targetId: string | null; targetTitle: string | null; createdAt: Date };
export type Setting = { id: string; value: string };
export type PlagiarismReport = { id: string; score: number; matches: string; provider: string; createdAt: Date; postId: string | null };
export type MediaAsset = {
  id: string; url: string; source: string; attribution: string | null; alt: string | null; caption?: string | null; createdAt: Date; updatedAt?: Date;
};
export type AIUsage = { id: string; action: string; tokens: number; createdAt: Date; userId: string };

export type Lang = "en" | "nl" | "fr";
export type Localized = Record<Lang, string>;

/** Category shared by all languages (name/description per language). */
export type Category = {
  id: string;
  slug: string; // unique across the whole site (one slug for EN/NL/FR)
  name: Localized;
  description: Localized;
  icon: string; // lucide icon name, see lib/category-icons
  color: string; // hex accent
  coverImage: string | null;
  coverAlt: string | null;
  order: number;
  createdAt: Date;
  updatedAt: Date;
};

/** Editable site pages. `id` is the page key. */
export type PageKey = "about" | "privacy-policy" | "disclaimer" | "contact-info";
export type PageValue = { title: string; text: string };
export type SitePage = {
  id: PageKey;
  title: Localized;
  intro: Localized; // hero subtitle / short lead
  content: Localized; // rich text (Tiptap HTML)
  metaTitle: Localized;
  metaDescription: Localized;
  values: Record<Lang, PageValue[]>; // about page only
  email: string | null; // contact-info only
  phone: string | null;
  address: string | null;
  mapEmbedUrl: string | null;
  updatedAt: Date;
  updatedBy: string | null;
};

/** Contact form submission. */
export type Message = {
  id: string; name: string; email: string; subject: string; message: string; locale: string;
  read: boolean; createdAt: Date;
};

/** Newsletter subscriber (public sign-up form, /admin/subscribers). */
export type Subscriber = {
  id: string; email: string; locale: string; consent: boolean; source: string; createdAt: Date;
};

/** Stored shape: `id` lives in `_id`. */
export type Doc<T extends { id: string }> = Omit<T, "id"> & { _id: string };
