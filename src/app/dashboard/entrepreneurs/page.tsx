import { redirect } from "next/navigation";

import EnterpriseManagementClient from "@/components/commerce/EnterpriseManagementClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getDefaultRedirectForSession, hasAnyRole } from "@/lib/auth/session";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function EntrepreneursManagementPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/empreendedores/gestao");
  if (!hasAnyRole(session, ["admin"])) redirect(getDefaultRedirectForSession(session));

  const data = getCommerceSnapshot(await getAuthToken());
  if (!data.viewer?.admin) redirect("/portal");

  return (
    <DashboardLayout
      title="Empreendedores"
      subtitle="Aprove solicitações de empreendedores e acompanhe os negócios publicados na vitrine."
      actions={[{ label: "Verificar empreendedores", href: "/portal/membros", variant: "outline" }]}
    >
      <EnterpriseManagementClient initialData={data} />
    </DashboardLayout>
  );
}
