import { notFound } from "next/navigation";
import { PageEditor, type PageData } from "@/components/studio/page-editor";
import { studioPage } from "@/lib/studio-queries";

export const metadata = { title: "Edit page" };
const KEYS = ["about", "privacy-policy", "disclaimer", "contact-info"];

export default async function EditPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!KEYS.includes(key)) notFound();
  const p = await studioPage(key);
  if (!p) notFound();
  const data: PageData = {
    id: p.id as PageData["id"], title: p.title, intro: p.intro, content: p.content, metaTitle: p.metaTitle, metaDescription: p.metaDescription,
    values: p.values ?? { en: [], nl: [], fr: [] }, email: p.email, phone: p.phone, address: p.address, mapEmbedUrl: p.mapEmbedUrl,
    updatedAt: new Date(p.updatedAt).toISOString(),
  };
  return <PageEditor key={key} initial={data} />;
}
