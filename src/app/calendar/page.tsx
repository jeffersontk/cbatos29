import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import CalendarClient from "@/components/activities/CalendarClient";
import { calendarDateRange } from "@/lib/activities/dates";
import { getPublicActivitySnapshot } from "@/lib/server/activities";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const range = calendarDateRange();
  const data = await getPublicActivitySnapshot(range);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-20 pt-28">
        <section className="rounded-[28px] bg-primary px-6 py-8 text-primary-foreground shadow-strong">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Calendário da igreja</h1>
          <p className="mt-3 max-w-3xl text-primary-foreground/85">Consulte cultos, aulas e eventos publicados pela comunidade.</p>
        </section>
        <CalendarClient initialData={data} initialRange={range} publicView />
      </main>
      <Footer />
    </div>
  );
}
