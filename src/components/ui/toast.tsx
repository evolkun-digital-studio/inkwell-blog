"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type ToastOpts = { tone?: "default" | "error"; action?: { label: string; href: string }; duration?: number };
type Toast = ToastOpts & { id: number; message: string };
type Push = (message: string, opts?: ToastOpts) => void;

const Ctx = createContext<Push>(() => {});

/** One small toast system: bottom-center, auto-dismiss, stacks up to 3. No motion. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback<Push>((message, opts = {}) => {
    const id = ++seq.current;
    setItems((l) => [...l.filter((t) => t.message !== message).slice(-2), { id, message, ...opts }]);
    setTimeout(() => dismiss(id), opts.duration ?? 3200);
  }, [dismiss]);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-8">
        {items.map((t) => (
          <div key={t.id}
            className={cn("pointer-events-auto flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-full px-5 py-3 text-[14px]",
              t.tone === "error" ? "bg-[#B3261E] text-[#fff]" : "bg-ink text-canvas")}>
            <span className="[overflow-wrap:anywhere]">{t.message}</span>
            {t.action && (
              <Link href={t.action.href} onClick={() => dismiss(t.id)} className="shrink-0 underline underline-offset-2">{t.action.label}</Link>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
