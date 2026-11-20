import { cn } from "@/lib/utils";

/** Plain text for empty lists: a short title, a line of help and an optional action. */
export function EmptyState({ title, text, children, className }: { title: string; text?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("tile flex flex-col items-start px-6 py-12 sm:px-10", className)}>
      <p className="text-[22px] leading-tight tracking-[-0.015em] text-ink [font-weight:500]">{title}</p>
      {text && <p className="mt-2 max-w-md text-[16px] leading-relaxed text-ink-soft">{text}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
