import { headers } from "next/headers";
import { StudioEditor } from "@/components/editor/studio-editor";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getPublications } from "@/lib/queries";
import { blankDraft } from "@/lib/editor-draft";
import { categoryOptions } from "@/lib/studio-queries";

export const metadata = { title: "New article" };

export default async function NewArticle({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const user = (await getCurrentUser())!;
  const [pubs, categories] = await Promise.all([getPublications().then((l) => l.map((p) => ({ id: p.id, name: p.name }))), categoryOptions()]);
  const host = (await headers()).get("host") ?? "localhost";
  const locale = lang === "nl" || lang === "fr" ? lang : "en";
  return <StudioEditor initial={blankDraft(locale, user.username, user.name)} publications={pubs} categories={categories} isAdmin={isAdmin(user)} siteHost={host} />;
}
