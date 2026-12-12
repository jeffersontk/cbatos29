import Link from "next/link";
import {redirect} from "next/navigation";

import EntrepreneurPortalClient from "@/components/commerce/EntrepreneurPortalClient";
import {Button} from "@/components/ui/button";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getCommerceSnapshot} from "@/lib/server/commerce";
export const dynamic="force-dynamic";
export default async function MyBusinessesPage(){
 const session=await getAuthSession(); if(!session?.memberId) redirect("/login?next=/portal/negocios");
 const data=getCommerceSnapshot(await getAuthToken(),"member");
 return <div className="min-w-0 space-y-6"><Button asChild variant="outline"><Link href="/empreendedores">Voltar à vitrine</Link></Button><h1 className="text-2xl font-semibold">Meus negócios</h1><EntrepreneurPortalClient initialData={data}/></div>;
}
