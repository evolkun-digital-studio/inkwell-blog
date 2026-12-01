import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FormField({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center justify-between text-[15px]">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={cn("admin-field", props.className)} />;
}

export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn("admin-field", props.className)} />;
}

export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cn("admin-field", props.className)} />;
}

export function RichTextEditor({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("studio-writing-area", className)}>{children}</div>;
}
