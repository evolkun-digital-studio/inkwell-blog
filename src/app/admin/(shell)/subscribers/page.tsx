import { Download } from "lucide-react";
import { getDb } from "@/db";
import { RemoveSubscriber } from "@/components/studio/remove-subscriber";

export const metadata = { title: "Subscribers" };
export const dynamic = "force-dynamic";

const LANG: Record<string, string> = { en: "English", nl: "Dutch", fr: "French" };

export default async function SubscribersPage() {
  const db = await getDb();
  const [rows, total] = await Promise.all([db.subscribers.find().sort({ createdAt: -1 }).limit(1000).toArray(), db.subscribers.countDocuments()]);
  const byLang = Object.fromEntries(["en", "nl", "fr"].map((l) => [l, rows.filter((r) => r.locale === l).length]));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[40px] leading-tight">Subscribers</h2>
          <p className="mt-1 text-[17px] text-ink-soft">People who signed up for the newsletter on the site (with consent).</p>
        </div>
        <a href="/api/admin/subscribers?format=csv" className="btn-primary" download>
          <Download size={16} aria-hidden /> Export CSV
        </a>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Total", total], ["English", byLang.en], ["Dutch", byLang.nl], ["French", byLang.fr]].map(([k, v]) => (
          <div key={k} className="rounded-card border border-line bg-paper p-4">
            <dt className="text-[12px] uppercase tracking-[0.2em] text-ink-soft">{k}</dt>
            <dd className="mt-1 text-[28px] leading-none text-ink">{v}</dd>
          </div>
        ))}
      </dl>

      {rows.length === 0 ? (
        <p className="mt-10 rounded-card border border-dashed border-line p-10 text-center text-ink-soft">No subscribers yet. The sign-up form is at the bottom of every public page.</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-card border border-line bg-paper">
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <thead className="border-b border-line text-[12px] uppercase tracking-[0.16em] text-ink-soft">
              <tr><th className="px-4 py-3 font-normal">Email</th><th className="px-4 py-3 font-normal">Language</th><th className="px-4 py-3 font-normal">Signed up</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="px-4 py-3 text-ink">{r.email}</td>
                  <td className="px-4 py-3 text-ink-soft">{LANG[r.locale] ?? r.locale}</td>
                  <td className="px-4 py-3 text-ink-soft"><time dateTime={r.createdAt.toISOString()}>{r.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</time></td>
                  <td className="px-4 py-2 text-right"><RemoveSubscriber id={r._id} email={r.email} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
