/* eslint-disable @next/next/no-img-element */
import { FileText } from "lucide-react";

export function Thumb({ src, size = 56 }: { src: string | null; size?: number }) {
  return src ? (
    <img src={src} alt="" className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-ink-faint" style={{ width: size, height: size }}><FileText size={20} /></span>
  );
}
