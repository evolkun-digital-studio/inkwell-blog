import { avatarColor, cn, initials } from "@/lib/utils";

export function Avatar({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full text-[#fff]", className)}
      style={{ width: size, height: size, background: avatarColor(name), fontSize: Math.max(9, size * 0.4) }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function PubIcon({ name, color, size = 20 }: { name: string; color?: string | null; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-[3px] font-serif text-[#fff]"
      style={{ width: size, height: size, background: color ?? "#242424", fontSize: size * 0.6 }} aria-hidden>
      {name[0]}
    </span>
  );
}
