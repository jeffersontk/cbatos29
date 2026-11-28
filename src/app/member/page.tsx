import { redirect } from "next/navigation";

import MemberDashboardClient from "@/components/member/MemberDashboardClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { hasMemberPortalAccess } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";
import { getActivitySnapshot } from "@/lib/server/activities";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export default async function MemberPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string | string[] }>;
}) {
  const session = await getAuthSession();

  if (!session?.memberId || !hasMemberPortalAccess(session)) {
    redirect("/login?next=/member");
  }

  const { google } = await searchParams;
  const googleLinkResult = google === "linked" || google === "failed" || google === "config" ? google : undefined;
  const snapshot = await getCommunitySnapshot(session, "member");

  const activityData = getActivitySnapshot(await getAuthToken(), "member");
  const commerceData = getCommerceSnapshot(await getAuthToken(), "member");
  return <MemberDashboardClient snapshot={snapshot} session={session} googleLinkResult={googleLinkResult} activityData={activityData} commerceData={commerceData} />;
}
