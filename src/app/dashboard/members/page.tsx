import { redirect } from "next/navigation";

import MembersManagementClient from "@/components/dashboard/MembersManagementClient";
import { getAuthSession } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";

export default async function MembersPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/membros");
  if (!canAccessDashboardPath(session, "/portal/membros")) redirect(getDefaultRedirectForSession(session));

  return (
    <MembersManagementClient
      initialData={await getCommunitySnapshot(session)}
      roles={session.roles}
    />
  );
}
