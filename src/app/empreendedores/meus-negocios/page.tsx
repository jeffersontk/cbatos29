import Link from "next/link";
import {redirect} from "next/navigation";
import Navigation from "@/components/Navigation";
import EntrepreneurPortalClient from "@/components/commerce/EntrepreneurPortalClient";
import {Button} from "@/components/ui/button";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getCommerceSnapshot} from "@/lib/server/commerce";
export const dynamic="force-dynamic";
export default async function MyBusinessesPage(){
 const session=await getAuthSession(); if(!session?.memberId) redirect("/login?next=/empreendedores/meus-negocios");
 const data=getCommerceSnapshot(await getAuthToken(),"member");
 return <div className="glass-app-background min-h-screen"><Navigation/><main className="mx-auto max-w-7xl space-y-6 px-4 pb-16 pt-28"><Button asChild variant="outline"><Link href="/empreendedores">Voltar à vitrine</Link></Button><h1 className="text-2xl font-semibold">Meus negócios</h1><EntrepreneurPortalClient initialData={data}/></main></div>;
}
