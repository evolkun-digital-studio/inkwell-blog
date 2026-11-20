import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getCurrentUser, isStaff, revokeCurrentSession } from "@/lib/auth";
import messages from "@/messages/en.json";
import { SITE_NAME } from "@/lib/config";
import "@fontsource/inter/300.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/300-italic.css";
import "@fontsource/inter/400-italic.css";
import "../globals.css";

export const metadata: Metadata = { title: { default: `Admin · ${SITE_NAME}`, template: `%s · Admin` }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The admin panel is only for admins and sub-admins. /admin/login is the one public page. */
export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  if (pathname !== "/admin/login") {
    const user = await getCurrentUser();
    if (!user) redirect(`/admin/login?next=${encodeURIComponent(pathname || "/admin")}`);
    if (!isStaff(user)) {
      await revokeCurrentSession();
      redirect("/admin/login?error=forbidden");
    }
  }
  return (
    <html lang="en">
      <body className="admin font-sans text-ink">
        <NextIntlClientProvider locale="en" messages={messages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
