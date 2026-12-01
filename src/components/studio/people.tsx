"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "./shell";

type Person = { id: string; name: string; email: string; role: string; posts: number };

const call = async (method: string, body: object) => {
  const r = await fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) alert((await r.json()).error ?? "Something went wrong");
  return r.ok;
};

export function TeamTable({ people, meId }: { people: Person[]; meId: string }) {
  const router = useRouter();
  return (
    <Card className="mt-6 divide-y divide-black/[0.06]">
      {people.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
          <Avatar name={p.name} size={40} />
          <div className="min-w-0 flex-1">
            <p className="">{p.name} {p.id === meId && <span className="text-sm font-normal text-ink-soft">(you)</span>}</p>
            <p className="text-sm text-ink-soft">{p.email} · {p.posts} article{p.posts === 1 ? "" : "s"}</p>
          </div>
          <select defaultValue={p.role} onChange={async (e) => { if (await call("PATCH", { id: p.id, role: e.target.value })) router.refresh(); else e.target.value = p.role; }}
            className="h-10 rounded-xl border border-black/[0.08] bg-white px-3 text-sm" aria-label={`Role for ${p.name}`}>
            <option value="admin">Admin</option><option value="subadmin">Sub-admin</option>
          </select>
          {p.id !== meId && (
            <button onClick={async () => {
              if (!confirm(`Remove ${p.name}? They can no longer sign in. Their ${p.posts} article(s) move to you and keep ${p.name} as the author name. This can't be undone.`)) return;
              if (await call("DELETE", { id: p.id })) router.refresh();
            }} className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm text-[#C2272D] hover:bg-[#FDECEC]" aria-label={`Remove ${p.name}`}>
              <Trash2 size={16} /> Remove
            </button>
          )}
        </div>
      ))}
    </Card>
  );
}

export function AddPerson() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "subadmin" });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    if (await call("POST", f)) { setOpen(false); setF({ name: "", email: "", password: "", role: "subadmin" }); router.refresh(); }
    setBusy(false);
  };
  const input = "h-11 w-full rounded-xl border border-black/[0.08] px-3 text-[15px] outline-none focus:border-[#4E6B44]";
  if (!open) return (
    <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-4 py-2 text-[15px] text-white"><UserPlus size={17} /> Add team member</button>
  );
  return (
    <Card className="w-full p-6">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <input required placeholder="Full name" className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input required pattern="\S{3,200}" title="3+ characters, no spaces" autoCapitalize="none" placeholder="Login ID or email" className={input} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input required minLength={12} type="text" placeholder="Temporary password (12+ characters)" className={input} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <select className={input} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
          <option value="subadmin">Sub-admin — writes &amp; edits</option><option value="admin">Admin — everything</option>
        </select>
        <div className="flex gap-3 sm:col-span-2">
          <button disabled={busy} className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-5 py-2 text-[15px] text-white">{busy && <Loader2 size={15} className="animate-spin" />} Add</button>
          <button type="button" onClick={() => setOpen(false)} className="rounded-full px-4 py-2 text-[15px] text-ink-soft">Cancel</button>
        </div>
        <p className="text-xs text-ink-soft sm:col-span-2">Share the login ID and temporary password with them. They sign in at /admin/login and can change both under My account.</p>
      </form>
    </Card>
  );
}
