import {redirect} from "next/navigation";


import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getActivitySnapshot} from "@/lib/server/activities";
import MemberActivitiesClient from "./MemberActivitiesClient";
export default async function MemberSectionPage({title,section}:{title:string;section:"events"|"ebd"|"ministries"|"serving"}){
 const session=await getAuthSession();if(!session?.memberId)redirect('/login?next='+encodeURIComponent('/portal'));
 const data=getActivitySnapshot(await getAuthToken(),"member");
 return <div className="min-w-0 space-y-5"><h1 className="text-2xl font-semibold">{title}</h1><MemberActivitiesClient section={section} showMinistries={section==="ministries"} initialData={data} initialNow={data.generatedAt}/></div>;
}
