import "server-only";
import { getDb } from "@/db";

export type SiteSettings = {
  plagiarismMin: number;
  siteTagline: string;
};

const DEFAULTS: SiteSettings = {
  plagiarismMin: Number(process.env.PLAGIARISM_MIN_SCORE ?? 85),
  siteTagline: "Where good ideas find you",
};

export async function getSettings(): Promise<SiteSettings> {
  const db = await getDb();
  const rows = await db.settings.find().toArray();
  const s: Record<string, unknown> = { ...DEFAULTS };
  for (const r of rows) {
    if (!(r._id in DEFAULTS)) continue;
    try { s[r._id] = JSON.parse(r.value); } catch { s[r._id] = r.value; }
  }
  return s as SiteSettings;
}

export async function saveSettings(patch: Partial<SiteSettings>) {
  const db = await getDb();
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in DEFAULTS)) continue;
    await db.settings.updateOne({ _id: key }, { $set: { value: JSON.stringify(value) } }, { upsert: true });
  }
}
