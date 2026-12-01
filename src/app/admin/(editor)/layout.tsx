import { redirect } from "next/navigation";
import { getCurrentUser, isStaff, revokeCurrentSession } from "@/lib/auth";

export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (!isStaff(user)) { await revokeCurrentSession(); redirect("/admin/login?error=forbidden"); }
  return children;
}
