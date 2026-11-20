import { PostCardSkeleton } from "@/components/posts/cards";

export default function Loading() {
  return (
    <div className="mx-auto max-w-page px-5 pb-20 pt-10 sm:px-6 md:pt-16 lg:px-8" aria-busy="true">
      <div className="h-3 w-40 rounded-full bg-surface" />
      <div className="mt-14 max-w-3xl space-y-4"><div className="h-3 w-24 rounded-full bg-surface" /><div className="h-12 w-3/4 rounded-full bg-surface" /><div className="h-4 w-2/3 rounded-full bg-surface" /></div>
      <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <PostCardSkeleton key={i} />)}
      </div>
    </div>
  );
}
