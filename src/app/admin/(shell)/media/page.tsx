import { MediaGrid } from "@/components/studio/media-grid";
import { studioMedia } from "@/lib/studio-queries";

export default async function MediaPage() {
  const items = await studioMedia();
  return (
    <div>
      <h2 className="text-[40px] leading-tight">Media library</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Uploads, stock photos and AI images. Click an image to edit its alt text, caption and credit.</p>
      <MediaGrid items={items.map((m) => ({
        id: m.id, url: m.url, source: m.source, alt: m.alt, caption: m.caption ?? null, attribution: m.attribution, createdAt: m.createdAt.toISOString(),
      }))} />
    </div>
  );
}
