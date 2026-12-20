import { redirect } from "next/navigation";

import EbdManagementClient from "@/components/activities/EbdManagementClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function EbdPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/ebd/gestao");
  if (!canAccessDashboardPath(session, "/portal/ebd/gestao")) redirect(getDefaultRedirectForSession(session));

  const data=getActivitySnapshot(await getAuthToken());
  const query=searchParams?await searchParams:{};
  if(typeof query.class==='string'&&query.class!=='new'){
    if(!data.classes.some(row=>row.id===query.class&&row.canManage))redirect('/portal/ebd');
    const params=new URLSearchParams();
    for(const key of ['lesson','section','period'])if(typeof query[key]==='string')params.set(key,query[key]);
    redirect(`/portal/ebd/${encodeURIComponent(query.class)}${params.size?'?'+params:''}`);
  }
  return <EbdManagementClient initialData={data} session={session} />;
}
