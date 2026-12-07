import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth/server";
import { getLandingDocument } from "@/lib/server/landing";
import LandingManagementClient from "@/components/landing/LandingManagementClient";
import { all } from "@/lib/server/db";

export default async function LandingManagementPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");
  if (!session.roles.includes("admin")) redirect("/dashboard");
  const broadcastGroups=all<{id:string;label:string}>("SELECT g.id,m.name || ' · ' || g.name AS label FROM ministry_groups g JOIN act_ministries m ON m.id=g.ministryId WHERE g.archived=0 AND m.archived=0 ORDER BY m.name,g.name");
  return <LandingManagementClient initialData={getLandingDocument()} broadcastGroups={broadcastGroups}/>;
}
