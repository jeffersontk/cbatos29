import {redirect} from "next/navigation";
import Link from "next/link";
import NavigationClient from "@/components/NavigationClient";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getActivitySnapshot} from "@/lib/server/activities";
import MemberActivitiesClient from "./MemberActivitiesClient";
export default async function MemberSectionPage({title,section}:{title:string;section:"events"|"ebd"|"ministries"|"serving"}){
 const session=await getAuthSession();if(!session?.memberId)redirect('/login?next='+encodeURIComponent('/member'));
 const data=getActivitySnapshot(await getAuthToken(),"member");
 return <div className="glass-app-background min-h-screen"><NavigationClient position="sticky" session={session}/><main className="mx-auto max-w-7xl space-y-5 px-4 py-6"><Link className="inline-flex min-h-11 items-center text-primary underline" href="/member">Voltar ao portal</Link><h1 className="text-2xl font-semibold">{title}</h1><MemberActivitiesClient section={section} showMinistries={section==="ministries"} initialData={data} initialNow={data.generatedAt}/></main></div>;
}
