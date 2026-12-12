import { notFound,redirect } from "next/navigation";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import MinistriesManagementClient from "@/components/activities/MinistriesManagementClient";
import { getAuthSession,getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath,getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";
import { canOpenMinistry } from "@/lib/activities/ministry-visibility";

export default async function MinistryPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const session=await getAuthSession();
  if(!session) redirect(`/login?next=${encodeURIComponent(`/portal/ministerios/gestao/${id}`)}`);
  if(!canAccessDashboardPath(session,"/portal/ministerios/gestao")) redirect(getDefaultRedirectForSession(session));
  const data=getActivitySnapshot(await getAuthToken());
  const ministry=data.ministries.find(item=>item.id===id);
  if(!ministry||!canOpenMinistry(ministry,session)) notFound();
  return <DashboardLayout title={ministry.name} subtitle={`Responsável · ${ministry.leaderName}`} actions={[{label:"Todos os ministérios",href:"/portal/ministerios/gestao",variant:"outline"},{label:"Ver calendário",href:"/portal/agenda/gestao",variant:"outline"}]}><MinistriesManagementClient initialData={data} session={session} ministryId={id}/></DashboardLayout>;
}
