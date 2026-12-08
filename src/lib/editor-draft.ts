import type { Post } from "@/db/schema";
import type { Draft, Lang } from "@/components/editor/types";
import { resolveAuthorName } from "@/lib/author-name";

export function draftFromPost(p: Post, authorUsername: string, authorName: string): Draft {
  return {
    id: p.id, title: p.title === "Untitled article" ? "" : p.title, subtitle: p.subtitle ?? "", content: p.content,
    coverImage: p.coverImage, coverAlt: p.coverAlt ?? "", coverCredit: p.coverCredit, locale: p.locale as Lang,
    translationGroupId: p.translationGroupId, contentType: p.contentType, categoryId: p.categoryId ?? null,
    tags: p.tags.split(",").map((t) => t.trim()).filter(Boolean), byline: resolveAuthorName(p.byline, { name: authorName, username: authorUsername }),
    isFeatured: p.isFeatured, isStaffPick: p.isStaffPick, metaTitle: p.metaTitle ?? "", metaDescription: p.metaDescription ?? "",
    focusKeyword: p.focusKeyword ?? "", slug: p.slug, publicationId: p.publicationId,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString().slice(0, 10) : null, scheduledAt: p.scheduledAt?.toISOString() ?? null,
    status: p.status, authorUsername, updatedAt: p.updatedAt.toISOString(),
  };
}

export function blankDraft(locale: Lang, authorUsername: string, authorName: string): Draft {
  return {
    title: "", subtitle: "", content: "", coverImage: null, coverAlt: "", coverCredit: null, locale, translationGroupId: null,
    contentType: "journal", categoryId: null, tags: [], byline: resolveAuthorName(null, { name: authorName, username: authorUsername }), isFeatured: false, isStaffPick: false,
    metaTitle: "", metaDescription: "", focusKeyword: "", slug: "", publicationId: null, publishedAt: null, scheduledAt: null,
    status: "draft", authorUsername, updatedAt: null,
  };
}
