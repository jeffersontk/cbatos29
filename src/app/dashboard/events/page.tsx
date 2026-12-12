import { redirect } from "next/navigation";

import EventsManagementClient from "@/components/activities/EventsManagementClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function EventsPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/eventos/gestao");
  if (!canAccessDashboardPath(session, "/portal/eventos/gestao")) redirect(getDefaultRedirectForSession(session));

  const token = await getAuthToken();
  return <EventsManagementClient initialData={getActivitySnapshot(token)} commerceData={getCommerceSnapshot(token)} />;
}
