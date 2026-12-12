import { redirect } from "next/navigation";

import EbdManagementClient from "@/components/activities/EbdManagementClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function EbdPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/ebd/gestao");
  if (!canAccessDashboardPath(session, "/portal/ebd/gestao")) redirect(getDefaultRedirectForSession(session));

  return <EbdManagementClient initialData={getActivitySnapshot(await getAuthToken())} session={session} />;
}
