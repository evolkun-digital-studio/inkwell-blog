import { redirect } from "next/navigation";
import { AddPerson, TeamTable } from "@/components/studio/people";
import { Card } from "@/components/studio/shell";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { studioTeam } from "@/lib/studio-queries";

export default async function TeamPage() {
  const me = await getCurrentUser();
  if (!isAdmin(me)) redirect("/admin");
  const people = await studioTeam();
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[34px] tracking-tight">Team</h2>
          <p className="mt-1 text-[17px] text-ink-soft">Only admins and sub-admins can write, edit and publish.</p>
        </div>
        <AddPerson />
      </div>
      <Card className="mt-6 grid gap-4 p-6 text-sm sm:grid-cols-2">
        <div><p className="">Admin</p><p className="mt-1 text-ink-soft">Everything: articles, comments, team, settings, permanent delete, publishing below the originality threshold.</p></div>
        <div><p className="">Sub-admin</p><p className="mt-1 text-ink-soft">Write, edit, schedule and publish articles; moderate comments; media library; calendar; SEO. No access to team or settings.</p></div>
      </Card>
      <TeamTable people={people} meId={me!.id} />
    </div>
  );
}
