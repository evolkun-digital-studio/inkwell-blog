import Link from "next/link";
import { CommentsTable } from "@/components/studio/comments-table";
import { studioComments } from "@/lib/studio-queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Comments" };

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: s } = await searchParams;
  const status = s === "approved" ? "approved" : "pending";
  const { list, counts } = await studioComments(status);
  const tabs = [{ key: "pending", label: "Pending", n: counts.pending }, { key: "approved", label: "Approved", n: counts.approved }] as const;
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">Comments</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Guest comments appear on the website only after they are approved.</p>
      <div className="mt-6 flex gap-2">
        {tabs.map((t) => (
          <Link key={t.key} href={`/admin/comments?status=${t.key}`} aria-current={status === t.key ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-[15px]", status === t.key ? "bg-ink text-white" : "bg-white text-ink-soft hover:text-ink")}>
            {t.label} <span className="ml-1 opacity-70">{t.n}</span>
          </Link>
        ))}
      </div>
      <CommentsTable key={status} status={status} rows={list.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))} />
    </div>
  );
}
