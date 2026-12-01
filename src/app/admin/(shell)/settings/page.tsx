import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/studio/settings-form";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { publishedShowcasePosts } from "@/lib/studio-queries";

export default async function SettingsPage() {
  if (!isAdmin(await getCurrentUser())) redirect("/admin");
  const [{ articleSidebar: _sidebar, ...s }, showcasePosts] = await Promise.all([getSettings(), publishedShowcasePosts()]);
  void _sidebar; // managed on /admin/article-sidebar
  const e = process.env;
  const integrations = [
    { label: "OpenAI", ok: !!e.OPENAI_API_KEY, hint: "OPENAI_API_KEY — plagiarism web check, AI images, and AI writing if no Anthropic key" },
    { label: "Anthropic (Claude)", ok: !!e.ANTHROPIC_API_KEY, hint: "ANTHROPIC_API_KEY — optional, AI writing" },
    { label: "Stock photos", ok: !!(e.UNSPLASH_ACCESS_KEY || e.PEXELS_API_KEY || e.PIXABAY_API_KEY), hint: "UNSPLASH_ACCESS_KEY, PEXELS_API_KEY, PIXABAY_API_KEY" },
    { label: "Cloudflare R2 image storage", ok: !!(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET_NAME && e.R2_PUBLIC_URL), hint: "R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL" },
    { label: "Database (MongoDB)", ok: /^mongodb(\+srv)?:\/\//.test(e.MONGODB_URI ?? ""), hint: `MONGODB_URI — database "${e.MONGODB_DB || "inkwell"}"` },
  ];
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">Settings</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Publishing rules and integrations.</p>
      <SettingsForm initial={s} integrations={integrations} showcasePosts={showcasePosts.map((p) => ({ id: p._id, title: p.title, locale: p.locale, coverImage: p.coverImage }))} />
    </div>
  );
}
