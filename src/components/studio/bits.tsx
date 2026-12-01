"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useClientValue } from "@/lib/use-client-value";

export function Greeting({ drafts }: { drafts: number }) {
  const g = useClientValue(() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  }, "Hello");
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">{g}</h2>
      <p className="mt-1 text-[17px] text-ink-soft">{drafts} draft{drafts === 1 ? "" : "s"} in progress</p>
    </div>
  );
}

export function RefreshButton() {
  const router = useRouter();
  const [spin, setSpin] = useState(false);
  return (
    <button onClick={() => { setSpin(true); router.refresh(); setTimeout(() => setSpin(false), 700); }} aria-label="Refresh" className="rounded-md p-2 text-ink-soft hover:bg-black/5">
      <RefreshCw size={20} strokeWidth={1.5} className={spin ? "animate-spin" : ""} />
    </button>
  );
}

export function LocalTime({ date, withTime }: { date: string | Date | null; withTime?: boolean }) {
  const s = useClientValue(
    () => (date ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }) : ""),
    "",
  );
  return <>{s || "—"}</>;
}
