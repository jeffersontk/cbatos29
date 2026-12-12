import { redirect } from "next/navigation";
import StoreManagementClient from "@/components/commerce/StoreManagementClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function StorePage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/loja/gestao");
  if (!canAccessDashboardPath(session, "/portal/loja/gestao")) redirect(getDefaultRedirectForSession(session));

  const data = await getCommerceSnapshot(await getAuthToken());
  const initialData = { ...data, tickets: [], enterprises: [], ownEnterprises: [], people: [] };

  return <StoreManagementClient initialData={initialData} />;
}
