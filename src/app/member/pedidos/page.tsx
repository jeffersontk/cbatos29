import {redirect} from "next/navigation";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getCommerceSnapshot} from "@/lib/server/commerce";
import MemberCommerceClient from "@/components/member/MemberCommerceClient";

export default async function MemberOrdersPage() {
  const session=await getAuthSession();
  if(!session?.memberId)redirect("/login?next=/portal/pedidos");
  const data=getCommerceSnapshot(await getAuthToken(),"member");
  return <div className="min-w-0 space-y-5"><h1 className="mb-5 text-2xl font-semibold">Meus pedidos e ingressos</h1><MemberCommerceClient initialData={data}/></div>;
}
