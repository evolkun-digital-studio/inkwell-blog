import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/login-form";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { SITE_NAME } from "@/lib/config";

export const metadata: Metadata = { title: "Sign in" };

/** Only same-site /admin paths are allowed as a post-login destination (no open redirects). */
const safeNext = (n?: string) => (n && /^\/admin(\/|\?|$)/.test(n) && !n.startsWith("/admin/login") ? n : "/admin");

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const dest = safeNext(next);
  if (isStaff(await getCurrentUser())) redirect(dest);
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink font-serif text-lg text-white">{SITE_NAME[0]}</span>
          <span className="text-xl">{SITE_NAME} Admin</span>
        </div>
        <AdminLoginForm next={dest} forbidden={error === "forbidden"} />
      </div>
    </main>
  );
}
