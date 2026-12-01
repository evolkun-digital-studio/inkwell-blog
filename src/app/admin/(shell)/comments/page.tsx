import Link from "next/link";
import { CommentsTable } from "@/components/studio/comments-table";
import { studioComments } from "@/lib/studio-queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Comments" };

type Status = "all" | "pending" | "visible" | "hidden";

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ status?: string; post?: string; reported?: string }> }) {
  const params = await searchParams;
  const status: Status = params.status === "pending" || params.status === "visible" || params.status === "hidden" ? params.status : "all";
  const postId = params.post || undefined;
  const reported = params.reported === "1";
  const { list, counts, posts, selectedPost } = await studioComments({ status, postId, reported });
  const tabs: { key: Status; label: string; n: number }[] = [
    { key: "all", label: "All", n: counts.pending + counts.visible + counts.hidden },
    { key: "pending", label: "Pending", n: counts.pending },
    { key: "visible", label: "Visible", n: counts.visible },
    { key: "hidden", label: "Hidden", n: counts.hidden },
  ];
  const href = (next: Status, nextReported = reported) => {
    const query = new URLSearchParams({ status: next });
    if (postId) query.set("post", postId);
    if (nextReported) query.set("reported", "1");
    return `/admin/comments?${query}`;
  };
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">Comments</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Review, reply to, and moderate comments across your articles.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link key={tab.key} href={href(tab.key)} aria-current={status === tab.key ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-[15px]", status === tab.key ? "bg-ink text-white" : "bg-white text-ink-soft hover:text-ink")}>
            {tab.label} <span className="ml-1 opacity-70">{tab.n}</span>
          </Link>
        ))}
        <Link href={href("all", !reported)}
          aria-current={reported ? "page" : undefined} className={cn("rounded-full px-4 py-2 text-[15px]", reported ? "bg-ink text-white" : "bg-white text-ink-soft hover:text-ink")}>
          Reported <span className="ml-1 opacity-70">{counts.reported}</span>
        </Link>
      </div>
      <form method="get" className="mt-5 flex flex-wrap items-center gap-3">
        <input type="hidden" name="status" value={status} />
        {reported && <input type="hidden" name="reported" value="1" />}
        <label className="text-sm text-ink-soft">Filter by article
          <select name="post" defaultValue={postId ?? ""} className="ml-2 min-h-10 rounded-xl border border-black/10 bg-white px-3 text-ink">
            <option value="">All articles</option>
            {posts.map((post) => <option key={post.id} value={post.id}>{post.title} ({post.locale})</option>)}
          </select>
        </label>
        <button className="min-h-10 rounded-full border border-black/10 px-4 text-sm">Filter</button>
      </form>
      <CommentsTable
        key={`${status}:${postId ?? ""}:${reported}`}
        status={status}
        rows={list.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))}
        selectedPost={selectedPost}
      />
    </div>
  );
}
