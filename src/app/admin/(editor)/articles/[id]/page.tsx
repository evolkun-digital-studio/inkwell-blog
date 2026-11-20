import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { StudioEditor } from "@/components/editor/studio-editor";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getPublications } from "@/lib/queries";
import { categoryOptions, studioPost } from "@/lib/studio-queries";
import { draftFromPost } from "@/lib/editor-draft";

export const metadata = { title: "Edit article" };

export default async function EditArticle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const row = await studioPost(id);
  if (!row) notFound();
  const user = (await getCurrentUser())!;
  const [pubs, categories] = await Promise.all([getPublications().then((l) => l.map((p) => ({ id: p.id, name: p.name }))), categoryOptions()]);
  const host = (await headers()).get("host") ?? "localhost";
  return (
    <StudioEditor key={id} initial={draftFromPost(row.post, row.authorUsername, row.authorName)} publications={pubs} categories={categories} isAdmin={isAdmin(user)} siteHost={host}
      initialTab={tab === "seo" ? "seo" : tab === "enrich" ? "enrich" : "document"} />
  );
}
