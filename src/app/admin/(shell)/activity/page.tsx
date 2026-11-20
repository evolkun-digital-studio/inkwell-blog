import Link from "next/link";
import { Card } from "@/components/studio/shell";
import { LocalTime } from "@/components/studio/bits";
import { Avatar } from "@/components/ui/avatar";
import { studioActivity } from "@/lib/studio-queries";

export default async function ActivityPage() {
  const rows = await studioActivity(200);
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">Activity</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Who changed what, newest first.</p>
      <Card className="mt-8 divide-y divide-black/[0.06]">
        {rows.map((a) => (
          <div key={a.id} className="flex items-center gap-4 px-6 py-4">
            <Avatar name={a.name ?? "?"} size={36} />
            <p className="min-w-0 flex-1 text-[15px]">
              <span className="">{a.name ?? "Deleted user"}</span> {a.action}{" "}
              {a.targetTitle && (a.targetId ? <Link href={`/admin/articles/${a.targetId}`} className="text-[#4E6B44] hover:underline">“{a.targetTitle}”</Link> : <span>“{a.targetTitle}”</span>)}
            </p>
            <span className="shrink-0 text-sm text-ink-soft"><LocalTime date={a.createdAt} withTime /></span>
          </div>
        ))}
        {rows.length === 0 && <p className="p-10 text-center text-ink-soft">No activity yet.</p>}
      </Card>
    </div>
  );
}
