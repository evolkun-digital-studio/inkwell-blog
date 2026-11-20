"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

export function AdminLoginForm({ next, forbidden }: { next: string; forbidden: boolean }) {
  const [f, setF] = useState({ email: "", password: "" });
  const [err, setErr] = useState(forbidden ? "That account has no admin access." : "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const d = await r.json().catch(() => ({ error: `Server error (${r.status}).` }));
      if (!r.ok) { setErr(d.error ?? "Something went wrong."); setBusy(false); return; }
      // full navigation so the admin layout re-checks the new session
      window.location.href = next;
    } catch {
      setErr("Network error — is the server running?"); setBusy(false);
    }
  };

  const input = "mt-1.5 w-full rounded-xl border border-black/[0.08] bg-white px-4 py-3 text-[15px] outline-none focus:border-[#4E6B44]";
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-6 sm:p-8">
      <h1 className="text-2xl tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-ink-soft">For admins and sub-admins only.</p>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-6 space-y-4">
        <label className="block text-sm">Login ID or email
          <input required type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus className={input}
            value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </label>
        <label className="block text-sm">Password
          <input required type="password" autoComplete="current-password" className={input} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </label>
        {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
        <button disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#4E6B44] py-3 text-[15px] text-white hover:bg-[#3A5233] disabled:opacity-50">
          {busy && <Loader2 size={16} className="animate-spin" />} Sign in
        </button>
      </form>
    </div>
  );
}
