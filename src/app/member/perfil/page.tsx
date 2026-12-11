import { googleConfigured } from "@/lib/server/google";
import { one } from "@/lib/server/db";
import { redirect } from "next/navigation";

import MemberDashboardClient from "@/components/member/MemberDashboardClient";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { hasMemberPortalAccess } from "@/lib/auth/session";
import { getCommunitySnapshot } from "@/lib/server/community";
import { getActivitySnapshot } from "@/lib/server/activities";


export default async function MemberProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string | string[] }>;
}) {
  const session = await getAuthSession();

  if (!session?.memberId || !hasMemberPortalAccess(session)) {
    redirect("/login?next=/member/perfil");
  }

  const { google } = await searchParams;
  const googleLinkResult = google === "linked" || google === "failed" || google === "config" ? google : undefined;
  const snapshot = await getCommunitySnapshot(session, "member");

  const activityData = getActivitySnapshot(await getAuthToken(), "member");

  return <MemberDashboardClient snapshot={snapshot} session={session} googleLinkResult={googleLinkResult} googleConfigured={googleConfigured()} googleLinked={Boolean(one("SELECT 1 FROM oauth_accounts WHERE provider='google' AND memberId=?", session.memberId))} activityData={activityData} view="profile" />;
}
