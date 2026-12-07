import { redirect } from "next/navigation";

import MinistriesCatalogClient from "@/components/activities/MinistriesCatalogClient";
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
      title="Ministérios"
      subtitle="Escolha um ministério para acompanhar a equipe, os subgrupos e as escalas."
      actions={[{ label: "Ver calendário", href: "/dashboard/calendar", variant: "outline" }]}
    >
      <MinistriesCatalogClient initialData={getActivitySnapshot(await getAuthToken())} session={session} />
    </DashboardLayout>
  );
}
