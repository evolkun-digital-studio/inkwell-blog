import Link from "next/link";
import { Card, StatusPill } from "@/components/studio/shell";
import { studioSeoRows } from "@/lib/studio-queries";
import { seoChecks } from "@/lib/seo-score";
import { cn } from "@/lib/utils";

export default async function SeoPage() {
  const rows = (await studioSeoRows()).map((r) => {
    const checks = seoChecks(r);
    return { ...r, score: checks.reduce((n, c) => n + (c.ok ? c.weight : 0), 0), issues: checks.filter((c) => !c.ok).map((c) => c.label) };
  }).sort((a, b) => a.score - b.score);
  const avg = rows.length ? Math.round(rows.reduce((n, r) => n + r.score, 0) / rows.length) : 0;
  const tone = (s: number) => (s >= 80 ? "text-[#167A3A] bg-[#E8F5EC]" : s >= 50 ? "text-[#B45309] bg-[#FFF4E5]" : "text-[#C2272D] bg-[#FDECEC]");
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">SEO</h2>
      <p className="mt-1 text-[17px] text-ink-soft">On-page checks for every article, weakest first. Open an article and use the SEO tab to fix issues.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card className="p-6"><p className="text-ink-soft">Average score</p><p className="mt-1 text-[38px]">{avg}</p></Card>
        <Card className="p-6"><p className="text-ink-soft">Need work (&lt; 50)</p><p className="mt-1 text-[38px]">{rows.filter((r) => r.score < 50).length}</p></Card>
        <Card className="p-6"><p className="text-ink-soft">Missing meta description</p><p className="mt-1 text-[38px]">{rows.filter((r) => !r.metaDescription).length}</p></Card>
      </div>
      <Card className="mt-6 divide-y divide-black/[0.06]">
        {rows.map((r) => (
          <Link key={r.id} href={`/admin/articles/${r.id}?tab=seo`} className="flex items-start gap-4 px-6 py-4 hover:bg-black/[0.015]">
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px]", tone(r.score))}>{r.score}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate">{r.title}</p>
              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{r.issues.length ? r.issues.slice(0, 4).join(" · ") : "All checks pass"}</p>
            </div>
            <div className="hidden shrink-0 items-center gap-3 sm:flex">
              {r.originalityScore != null && <span className="text-sm text-ink-soft">{r.originalityScore}% original</span>}
              <StatusPill status={r.status} />
            </div>
          </Link>
        ))}
      </Card>
    </div>
  );
}
