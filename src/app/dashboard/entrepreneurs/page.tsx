import { redirect } from "next/navigation";

import EnterpriseManagementClient from "@/components/commerce/EnterpriseManagementClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getDefaultRedirectForSession, hasAnyRole } from "@/lib/auth/session";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function EntrepreneursManagementPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard/entrepreneurs");
  if (!hasAnyRole(session, ["admin"])) redirect(getDefaultRedirectForSession(session));

  const data = getCommerceSnapshot(await getAuthToken());
  if (!data.viewer?.admin) redirect("/member");

  return (
    <DashboardLayout
      title="Empreendedores"
      subtitle="Consulte e arquive negócios cadastrados. Os empreendedores verificados publicam diretamente na vitrine de membros."
      actions={[{ label: "Verificar empreendedores", href: "/dashboard/members", variant: "outline" }]}
    >
      <EnterpriseManagementClient initialData={data} />
    </DashboardLayout>
  );
}
