import { redirect } from "next/navigation";

import CellsManagementClient from "@/components/dashboard/CellsManagementClient";
import { getAuthSession } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";

export default async function CellsPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard/cells");
  if (!canAccessDashboardPath(session, "/dashboard/cells")) redirect(getDefaultRedirectForSession(session));

  return (
    <CellsManagementClient
      initialData={await getCommunitySnapshot(session)}
      isAdmin={session.roles.includes("admin")}
      memberId={session.memberId}
    />
  );
}
