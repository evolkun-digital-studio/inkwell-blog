"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Card } from "./shell";

type S = { plagiarismMin: number; siteTagline: string };

function Row({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-black/[0.06] px-6 py-5 last:border-0 sm:grid-cols-[1fr_280px] sm:items-center">
      <div><p className="">{label}</p><p className="text-sm text-ink-soft">{hint}</p></div>{children}
    </div>
  );
}

export function SettingsForm({ initial, integrations }: { initial: S; integrations: { label: string; ok: boolean; hint: string }[] }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    setBusy(false);
    if (r.ok) { setSaved(true); setTimeout(() => setSaved(false), 1800); } else alert("Could not save settings");
  };
  const input = "h-11 w-full rounded-xl border border-black/[0.08] px-3 text-[15px] outline-none focus:border-[#4E6B44]";
  return (
    <div className="mt-8 space-y-6">
      <Card>
        <h3 className="px-6 pt-6 text-[17px]">Content quality</h3>
        <Row label="Minimum originality to publish" hint="Articles below this plagiarism-check score can't be published (admins can override).">
          <div className="flex items-center gap-3"><input type="range" min={0} max={100} value={s.plagiarismMin} onChange={(e) => setS({ ...s, plagiarismMin: Number(e.target.value) })} className="flex-1 accent-[#4E6B44]" /><span className="w-12 text-right">{s.plagiarismMin}%</span></div>
        </Row>
        <Row label="Site tagline" hint="Used in the browser title of the home page."><input className={input} value={s.siteTagline} onChange={(e) => setS({ ...s, siteTagline: e.target.value })} /></Row>
      </Card>
      <button onClick={save} disabled={busy} className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-6 py-2.5 text-[15px] text-white">
        {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : null} {saved ? "Saved" : "Save settings"}
      </button>
      <Card>
        <h3 className="px-6 pt-6 text-[17px]">Integrations</h3>
        <p className="px-6 text-sm text-ink-soft">Set these in your .env file (or your hosting provider&apos;s environment variables).</p>
        <ul className="mt-3 divide-y divide-black/[0.06]">
          {integrations.map((i) => (
            <li key={i.label} className="flex items-center justify-between gap-4 px-6 py-4">
              <div><p className="">{i.label}</p><p className="text-sm text-ink-soft">{i.hint}</p></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] ${i.ok ? "bg-[#E8F5EC] text-[#167A3A]" : "bg-[#FFF4E5] text-[#B45309]"}`}>{i.ok ? "Connected" : "Demo mode"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
