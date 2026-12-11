import {redirect} from "next/navigation";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getCommerceSnapshot} from "@/lib/server/commerce";
import NavigationClient from "@/components/NavigationClient";
import MemberCommerceClient from "@/components/member/MemberCommerceClient";

export default async function MemberOrdersPage() {
  const session=await getAuthSession();
  if(!session?.memberId)redirect("/login?next=/member/pedidos");
  const data=getCommerceSnapshot(await getAuthToken(),"member");
  return <div className="glass-app-background min-h-screen"><NavigationClient position="sticky" session={session}/><main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8"><h1 className="mb-5 text-2xl font-semibold">Meus pedidos e ingressos</h1><MemberCommerceClient initialData={data}/></main></div>;
}
