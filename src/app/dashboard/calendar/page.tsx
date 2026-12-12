import { redirect } from "next/navigation";

import CalendarClient, { type CalendarSourceLinks } from "@/components/activities/CalendarClient";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { calendarDateRange } from "@/lib/activities/dates";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { canAccessDashboardPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { getActivitySnapshot } from "@/lib/server/activities";

export default async function CalendarPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/portal/agenda/gestao");
  if (!canAccessDashboardPath(session, "/portal/agenda/gestao")) redirect(getDefaultRedirectForSession(session));

  const range = calendarDateRange();
  const data = getActivitySnapshot(await getAuthToken(), undefined, range);
  const sourceLinks: CalendarSourceLinks = {
    ebd: canAccessDashboardPath(session, "/portal/ebd/gestao") ? "/portal/ebd/gestao" : "/portal/ebd",
    event: canAccessDashboardPath(session, "/portal/eventos/gestao") ? "/portal/eventos/gestao" : "/portal/eventos",
    serving: "/portal/escalas",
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
