import { redirect } from "next/navigation";
import MemberDashboardClient from "@/components/member/MemberDashboardClient";
import { getAuthSession } from "@/lib/auth/server";
import { hasMemberPortalAccess } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";

export default async function MemberCellsPage() {
  const session = await getAuthSession();
  if (!session?.memberId || !hasMemberPortalAccess(session)) redirect("/login?next=/portal/celulas");
  const snapshot = await getCommunitySnapshot(session, "member");
  return <MemberDashboardClient snapshot={snapshot} session={session} view="cells" />;
}
