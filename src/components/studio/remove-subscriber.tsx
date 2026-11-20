"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

/** Removes one subscriber (two clicks: the first one asks "Remove?"). */
export function RemoveSubscriber({ id, email }: { id: string; email: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; }
    setBusy(true);
    await fetch("/api/admin/subscribers", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    router.refresh();
  };
  return (
    <button type="button" onClick={remove} disabled={busy} aria-label={`Remove ${email}`}
      className={armed ? "inline-flex min-h-9 items-center rounded-full bg-[#FDECEC] px-3 text-[13px] text-[#B42318]" : "tap rounded-full text-ink-soft hover:text-[#B42318]"}>
      {armed ? "Remove?" : <Trash2 size={16} aria-hidden />}
    </button>
  );
}
