import { redirect } from "next/navigation";

import CalendarClient, { type CalendarSourceLinks } from "@/components/activities/CalendarClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { calendarDateRange } from "@/lib/activities/dates";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function CalendarPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard/calendar");
  if (!canAccessDashboardPath(session, "/dashboard/calendar")) redirect(getDefaultRedirectForSession(session));

  const range = calendarDateRange();
  const data = getActivitySnapshot(await getAuthToken(), undefined, range);
  const sourceLinks: CalendarSourceLinks = {
    ebd: canAccessDashboardPath(session, "/dashboard/ebd") ? "/dashboard/ebd" : "/member#member-ebd",
    event: canAccessDashboardPath(session, "/dashboard/events") ? "/dashboard/events" : "/member#member-events",
    serving: "/member#member-serving",
  };

  return (
    <DashboardLayout
      title="Calendário da igreja"
      subtitle="Acompanhe os compromissos da igreja, aulas, eventos publicados e escalas."
      actions={[{ label: "Calendário público", href: "/calendar", variant: "outline" }]}
    >
      <CalendarClient initialData={data} initialRange={range} canEdit={session.roles.includes("admin")} sourceLinks={sourceLinks} />
    </DashboardLayout>
  );
}
