import { cn } from "@/lib/utils";

/** Brand mark: open book + sparkle. */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={cn("shrink-0", className)}>
      <path d="M8 22c8-3.5 16-3.5 23 1v28c-7-4.5-15-4.5-23-1V22Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M56 22c-8-3.5-16-3.5-23 1v28c7-4.5 15-4.5 23-1V22Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M46 4c.4 4.2 3.8 7.6 8 8-4.2.4-7.6 3.8-8 8-.4-4.2-3.8-7.6-8-8 4.2-.4 7.6-3.8 8-8Z" fill="rgb(var(--c-amber))" />
    </svg>
  );
}
