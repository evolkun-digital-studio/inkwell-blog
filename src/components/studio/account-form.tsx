"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Card } from "./shell";

export function AccountForm({ initial, role }: { initial: { name: string; email: string }; role: string }) {
  const router = useRouter();
  const [f, setF] = useState({ name: initial.name, email: initial.email, newPassword: "", confirm: "", currentPassword: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (f.newPassword && f.newPassword !== f.confirm) { setMsg({ ok: false, text: "The new passwords don't match." }); return; }
    setBusy(true);
    const r = await fetch("/api/admin/account", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: f.currentPassword, name: f.name, email: f.email, ...(f.newPassword ? { newPassword: f.newPassword } : {}) }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: d.error ?? "Could not save." }); return; }
    setF((x) => ({ ...x, newPassword: "", confirm: "", currentPassword: "" }));
    setMsg({ ok: true, text: d.changed?.length ? `Saved: ${d.changed.join(", ")} updated.` : "Nothing changed." });
    router.refresh();
  };

  const input = "h-11 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[15px] outline-none focus:border-[#4E6B44]";
  const label = "block text-sm";
  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      <Card className="space-y-4 p-6">
        <h3 className="text-[17px]">Profile &amp; sign-in</h3>
        <label className={label}>Name
          <input required minLength={2} maxLength={80} className={`${input} mt-1.5`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label className={label}>Login ID or email
          <input required pattern="\S{3,200}" title="3+ characters, no spaces" autoCapitalize="none" spellCheck={false} autoComplete="username"
            className={`${input} mt-1.5`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <span className="mt-1 block text-xs font-normal text-ink-soft">This is what you type on the sign-in page. Role: {role === "admin" ? "Administrator" : "Sub-admin"}.</span>
        </label>
      </Card>
      <Card className="space-y-4 p-6">
        <h3 className="text-[17px]">Change password</h3>
        <p className="text-sm text-ink-soft">Leave empty to keep your current password. Changing it signs you out on other devices.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>New password
            <input type="password" minLength={12} autoComplete="new-password" className={`${input} mt-1.5`} value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} />
          </label>
          <label className={label}>Repeat new password
            <input type="password" minLength={12} autoComplete="new-password" className={`${input} mt-1.5`} value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
          </label>
        </div>
      </Card>
      <Card className="space-y-4 p-6">
        <label className={label}>Current password <span className="font-normal text-ink-soft">(required to save)</span>
          <input required type="password" autoComplete="current-password" className={`${input} mt-1.5`} value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} />
        </label>
        {msg && <p className={`text-sm ${msg.ok ? "text-[#167A3A]" : "text-red-600"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
        <button disabled={busy} className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-6 py-2.5 text-[15px] text-white disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Save changes
        </button>
      </Card>
    </form>
  );
}
