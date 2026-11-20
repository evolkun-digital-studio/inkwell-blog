import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Card } from "@/components/studio/shell";
import { LocalTime } from "@/components/studio/bits";
import { PAGE_LABEL, PAGE_PATH, type PageKey } from "@/lib/page-keys";
import { studioPages } from "@/lib/studio-queries";

export const metadata = { title: "Pages" };
const ORDER: PageKey[] = ["about", "contact-info", "privacy-policy", "disclaimer"];

export default async function PagesList() {
  const pages = await studioPages();
  const byId = new Map(pages.map((p) => [p.id, p]));
  return (
    <div>
      <h2 className="text-[40px] leading-tight">Pages</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Editable site pages in English, Dutch and French.</p>
      <Card className="mt-8 overflow-hidden">
        <ul>
          {ORDER.map((id) => {
            const p = byId.get(id);
            const langs = p ? (["en", "nl", "fr"] as const).filter((l) => p.title[l] && p.content[l].replace(/<[^>]+>/g, "").trim()) : [];
            return (
              <li key={id} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0">
                <Link href={`/admin/pages/${id}`} className="min-w-0 flex-1">
                  <p className="text-[19px] leading-tight">{PAGE_LABEL[id]}</p>
                  <p className="mt-0.5 text-[14px] text-ink-soft">
                    {PAGE_PATH[id]} · {langs.map((l) => l.toUpperCase()).join(" · ") || "empty"} · updated {p ? <LocalTime date={p.updatedAt} withTime /> : "—"}
                  </p>
                </Link>
                <a href={`/en${PAGE_PATH[id]}`} target="_blank" className="tap text-ink-soft hover:text-ink" aria-label={`View ${PAGE_LABEL[id]}`}><ExternalLink size={17} /></a>
                <Link href={`/admin/pages/${id}`} className="tap text-ink-soft hover:text-green" aria-label={`Edit ${PAGE_LABEL[id]}`}><ChevronRight size={20} /></Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
