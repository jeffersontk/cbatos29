import {redirect} from "next/navigation";


import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getActivitySnapshot} from "@/lib/server/activities";
import MemberActivitiesClient from "./MemberActivitiesClient";
import EbdHome from './EbdHome';
export default async function MemberSectionPage({title,section}:{title:string;section:"events"|"ebd"|"ministries"|"serving"}){
 const session=await getAuthSession();if(!session?.memberId)redirect('/login?next='+encodeURIComponent('/portal'));
 if(section==='ebd')return <EbdHome session={session} initialData={getActivitySnapshot(await getAuthToken(),session.roles.some(role=>role==='admin'||role==='ebd_teacher')?undefined:'member')}/>;
 const data=getActivitySnapshot(await getAuthToken(),"member");
 return <div className="min-w-0 space-y-5"><h1 className="text-2xl font-semibold">{title}</h1><MemberActivitiesClient section={section} showMinistries={section==="ministries"} initialData={data} initialNow={data.generatedAt}/></div>;
}
