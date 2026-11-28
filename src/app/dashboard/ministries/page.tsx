import { redirect } from "next/navigation";

import MinistriesManagementClient from "@/components/activities/MinistriesManagementClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function MinistriesPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard/ministries");
  if (!canAccessDashboardPath(session, "/dashboard/ministries")) redirect(getDefaultRedirectForSession(session));

  return (
    <DashboardLayout
      title="Ministérios e escalas"
      subtitle="Acompanhe interesses, organize a equipe e gerencie confirmações e substituições."
      actions={[{ label: "Ver calendário", href: "/dashboard/calendar", variant: "outline" }]}
    >
      <MinistriesManagementClient initialData={getActivitySnapshot(await getAuthToken())} session={session} />
    </DashboardLayout>
  );
}
