import Link from "next/link";
import { CalendarClock, ChevronRight, Eye, Heart, MessagesSquare } from "lucide-react";
import { Card, StatusPill } from "@/components/studio/shell";
import { Greeting, LocalTime, RefreshButton } from "@/components/studio/bits";
import { Thumb } from "@/components/studio/thumb";
import { studioCounts, studioOverview } from "@/lib/studio-queries";
import { formatCount } from "@/lib/utils";

export default async function Overview() {
  const [c, o] = await Promise.all([studioCounts(), studioOverview()]);
  const stats = [
    { label: "Articles", value: c.all, sub: "In your library" },
    { label: "Published", value: c.published, sub: "Live on the website" },
    { label: "Drafts", value: c.draft, sub: "Waiting for you" },
    { label: "Scheduled", value: c.scheduled, sub: "Queued to publish" },
  ];
  return (
    <div>
      <div className="flex items-start justify-between"><Greeting drafts={c.draft} /><RefreshButton /></div>

      <Card className="mt-8 grid grid-cols-2 divide-black/[0.06] bg-[#ffffff] lg:grid-cols-4 lg:divide-x">
        {stats.map((s) => (
          <div key={s.label} className="p-6">
            <p className="text-[15px] text-ink-soft">{s.label}</p>
            <p className="mt-1 text-[38px] leading-tight tracking-tight">{s.value}</p>
            <p className="text-sm text-ink-soft">{s.sub}</p>
          </div>
        ))}
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_400px]">
        <Card className="bg-[#ffffff]">
          <div className="flex items-center justify-between px-6 pt-6"><h3 className="text-[17px]">Recently edited</h3>
            <Link href="/admin/articles" className="flex items-center gap-1 text-[15px] text-[#4E6B44]">See all <ChevronRight size={16} /></Link></div>
          <ul className="mt-3 divide-y divide-black/[0.06]">
            {o.recent.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/articles/${p.id}`} className="flex items-center gap-4 bg-[#ffffff] px-6 py-3.5 hover:bg-black/[0.02]">
                  <Thumb src={p.coverImage} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px]">{p.title}</p>
                    <p className="text-sm text-ink-soft">{p.authorName} · Edited <LocalTime date={p.updatedAt} /></p>
                  </div>
                  <StatusPill status={p.status} />
                  <ChevronRight size={18} className="text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card className="bg-[#ffffff] p-6">
            <div className="flex items-start justify-between"><h3 className="text-[17px]">Publishing queue</h3><CalendarClock size={20} className="text-ink-soft" /></div>
            {o.queue.length === 0 ? (
              <p className="mt-3 text-[15px] text-ink-soft">Nothing is scheduled. Set a publish time from any article.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {o.queue.map((p) => (
                  <li key={p.id}><Link href={`/admin/articles/${p.id}`} className="block hover:underline">
                    <p className="truncate text-[15px]">{p.title}</p>
                    <p className="text-sm text-[#4E6B44]"><LocalTime date={p.scheduledAt} withTime /></p>
                  </Link></li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex justify-between border-t border-black/[0.06] pt-4 text-[15px]"><span>Scheduled posts</span><span>{c.scheduled}</span></div>
          </Card>

          <Card className="grid grid-cols-3 divide-x divide-black/[0.06] bg-[#ffffff]">
            {[{ icon: MessagesSquare, label: "Pending comments", v: o.pendingComments, href: "/admin/comments" }, { icon: Heart, label: "Likes", v: o.likes }, { icon: Eye, label: "Views", v: o.views }].map(({ icon: Icon, label, v, href }) => {
              const body = <><Icon size={18} className="text-ink-soft" /><p className="mt-2 text-2xl">{formatCount(v)}</p><p className="text-sm text-ink-soft">{label}</p></>;
              return href ? <Link key={label} href={href} className="block p-5 hover:bg-black/[0.02]">{body}</Link> : <div key={label} className="p-5">{body}</div>;
            })}
          </Card>

          <Card className="bg-[#ffffff] p-6">
            <div className="flex items-center justify-between"><h3 className="text-[17px]">Recent activity</h3>
              <Link href="/admin/activity" className="flex items-center gap-1 text-[15px] text-[#4E6B44]">See all <ChevronRight size={16} /></Link></div>
            <ul className="mt-4 space-y-3 text-sm">
              {o.activity.map((a) => (
                <li key={a.id}><span className="">{a.name ?? "Someone"}</span> {a.action}{a.targetTitle && <> <span className="text-ink-soft">“{a.targetTitle}”</span></>}
                  <span className="block text-xs text-ink-faint"><LocalTime date={a.createdAt} withTime /></span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
