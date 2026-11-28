import { formatMoney } from "@/lib/commerce/money";
import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicActivitySnapshot } from "@/lib/server/activities";
import { formatActivityDate } from "@/lib/activities/dates";

export default function EventsSection() {
  const published = getPublicActivitySnapshot();
  const scheduled = new Set(published.calendar.filter(item => item.source === "event").map(item => item.sourceId));
  const events = published.events.filter(item => item.status === "published" && scheduled.has(item.id)).slice(0, 4);
  return <section id="eventos" className="bg-muted/30 py-24"><div className="container mx-auto px-4">
    <div className="mx-auto mb-12 max-w-3xl text-center"><div className="mb-4 inline-flex rounded-2xl bg-primary-light p-3"><CalendarDays className="h-8 w-8 text-primary" /></div><h2 className="mb-4 text-primary">Próximos eventos</h2><p className="text-lg text-muted-foreground">Encontros para participar, aprender e servir juntos.</p></div>
    {!events.length && <p className="text-center text-muted-foreground">Nenhum evento público está com inscrições abertas no momento.</p>}
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{events.map(item => <Card key={item.id} className="overflow-hidden border-border/70"><div className="bg-primary px-5 py-4 text-sm text-primary-foreground">{formatActivityDate(item.startAt)}</div><CardHeader><CardTitle>{item.title}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground"><p>{item.description}</p><p className="flex items-center gap-2"><MapPin className="h-4 w-4" />{item.location}</p><p>{item.admission === "paid_members" ? "Exclusivo da igreja · " : ""}{(item.priceCents ?? 0) > 0 ? formatMoney(item.priceCents ?? 0) : "Gratuito"} · {Math.max(0, item.capacity - item.registrations)} vagas</p><Button asChild className="w-full" size="sm"><Link href="/loja">Ver participação na loja</Link></Button></CardContent></Card>)}</div>
  </div></section>;
}
