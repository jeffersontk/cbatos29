import { redirect } from "next/navigation";

import MinistriesCatalogClient from "@/components/activities/MinistriesCatalogClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function MinistriesPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/ministerios/gestao");
  if (!canAccessDashboardPath(session, "/portal/ministerios/gestao")) redirect(getDefaultRedirectForSession(session));

  return (
    <DashboardLayout
      title="Ministérios"
      subtitle="Escolha um ministério para acompanhar a equipe, os subgrupos e as escalas."
      actions={[{ label: "Ver calendário", href: "/portal/agenda/gestao", variant: "outline" }]}
    >
      <MinistriesCatalogClient initialData={getActivitySnapshot(await getAuthToken())} session={session} />
    </DashboardLayout>
  );
}
