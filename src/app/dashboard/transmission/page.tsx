import { redirect } from "next/navigation";
import { getAuthSession,getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath,getDefaultRedirectForSession } from "@/lib/auth/session";
import { getBroadcastDocument } from "@/lib/server/landing";
import BroadcastManagementClient from "@/components/activities/BroadcastManagementClient";

export default async function TransmissionPage(){
  const session=await getAuthSession();
  if(!session) redirect("/login?next=/portal/administracao/transmissao");
  if(!canAccessDashboardPath(session,"/portal/administracao/transmissao")) redirect(getDefaultRedirectForSession(session));
  return <BroadcastManagementClient initialData={getBroadcastDocument(await getAuthToken())}/>;
}
