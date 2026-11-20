import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/studio/shell";
import { studioCalendar } from "@/lib/studio-queries";
import { cn } from "@/lib/utils";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const now = new Date();
  const [y, mo] = m && /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const next = new Date(Date.UTC(y, mo, 1));
  const posts = await studioCalendar(first, next);
  const startPad = (first.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((startPad + days) / 7) * 7 }, (_, i) => i - startPad + 1);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const byDay = new Map<string, typeof posts>();
  for (const p of posts) {
    const d = p.status === "scheduled" ? p.scheduledAt : p.publishedAt;
    if (!d) continue;
    byDay.set(key(d), [...(byDay.get(key(d)) ?? []), p]);
  }
  const fmt = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const prev = new Date(Date.UTC(y, mo - 2, 1));
  const today = key(now);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[34px] tracking-tight">Calendar</h2>
          <p className="mt-1 text-[17px] text-ink-soft">Published and scheduled articles by day.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/admin/calendar?m=${fmt(prev)}`} className="rounded-lg bg-white p-2" aria-label="Previous month"><ChevronLeft size={18} /></Link>
          <span className="w-44 text-center text-lg">{first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</span>
          <Link href={`/admin/calendar?m=${fmt(next)}`} className="rounded-lg bg-white p-2" aria-label="Next month"><ChevronRight size={18} /></Link>
        </div>
      </div>
      <Card className="mt-8 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-black/[0.06] text-center text-sm text-ink-soft">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-3">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const date = d >= 1 && d <= days ? new Date(Date.UTC(y, mo - 1, d)) : null;
            const items = date ? byDay.get(key(date)) ?? [] : [];
            return (
              <div key={i} className={cn("min-h-[120px] border-b border-r border-black/[0.06] p-2", !date && "bg-black/[0.015]")}>
                {date && <span className={cn("inline-flex h-7 w-7 items-center justify-center rounded-full text-sm", key(date) === today && "bg-[#4E6B44] text-white")}>{d}</span>}
                <div className="mt-1 space-y-1">
                  {items.map((p) => (
                    <Link key={p.id} href={`/admin/articles/${p.id}`} title={p.title}
                      className={cn("block truncate rounded-md px-2 py-1 text-xs", p.status === "scheduled" ? "bg-[#E6ECDD] text-[#4E6B44]" : "bg-[#E8F5EC] text-[#167A3A]")}>
                      {p.title}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
