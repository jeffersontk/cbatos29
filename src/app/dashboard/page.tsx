import { redirect } from "next/navigation";
import DashboardHome from "@/components/dashboard/DashboardHome";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function DashboardPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");
  if (!canAccessDashboardPath(session, "/dashboard")) redirect(getDefaultRedirectForSession(session));
  const data = getCommunitySnapshot(session);
  const orders = canAccessDashboardPath(session,"/portal/loja/gestao")
    ? getCommerceSnapshot(await getAuthToken()).orders : [];
  return <DashboardHome session={session}
    people={data.members.filter(member=>!member.archived).length}
    pendingOrders={orders.filter(order=>order.status==="requested").length}
    pendingCells={data.requests.filter(request=>request.status==="pending").length}/>;
}
