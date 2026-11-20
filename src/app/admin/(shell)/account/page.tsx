import { redirect } from "next/navigation";
import { AccountForm } from "@/components/studio/account-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/admin/login");
  return (
    <div className="max-w-2xl">
      <h2 className="text-[34px] tracking-tight">My account</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Change your name, login ID and password.</p>
      <AccountForm initial={{ name: me.name, email: me.email }} role={me.role} />
    </div>
  );
}
