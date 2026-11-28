import { redirect } from "next/navigation";

import EbdManagementClient from "@/components/activities/EbdManagementClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function EbdPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard/ebd");
  if (!canAccessDashboardPath(session, "/dashboard/ebd")) redirect(getDefaultRedirectForSession(session));

  return <EbdManagementClient initialData={getActivitySnapshot(await getAuthToken())} session={session} />;
}
