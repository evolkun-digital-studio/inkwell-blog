import { redirect } from "next/navigation";
import { StudioShell } from "@/components/studio/shell";
import { getCurrentUser, isStaff, revokeCurrentSession } from "@/lib/auth";
import { unreadMessages } from "@/lib/studio-queries";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (!isStaff(user)) { await revokeCurrentSession(); redirect("/admin/login?error=forbidden"); }
  const unread = await unreadMessages();
  return <StudioShell user={{ name: user.name, email: user.email, role: user.role }} unread={unread}>{children}</StudioShell>;
}
