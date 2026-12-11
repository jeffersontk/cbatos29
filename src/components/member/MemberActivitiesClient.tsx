"use client";
import CatalogPhoto from "@/components/commerce/CatalogPhoto";

import EventInteractions from "./EventInteractions";
import MemberClass from "./MemberEbdClass";
import PaginatedList from "@/components/common/PaginatedList";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/commerce/money";
import { BookOpen, CalendarDays, HeartHandshake, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { ActivityFeedback, formatActivityDate, useActivityData } from "@/components/activities/ActivityControls";
import type { ActivityManager } from "@/components/activities/ActivityControls";
import type { ActivitySnapshot, MinistryRecord } from "@/lib/activities/types";


function MemberMinistry({ item, manager }: { item: MinistryRecord; manager: ActivityManager }) {
  const interest = manager.data.interests.find(row => row.ministryId === item.id);
  const volunteer = manager.data.volunteers.find(row => row.ministryId === item.id && row.active);
  const statuses = { new: "Interesse enviado", conversation: "Em conversa", integrated: "Integrado", declined: "Interesse encerrado" };
  return <article className="flex min-w-0 flex-col gap-3 rounded-2xl border p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="break-words font-semibold">{item.name}</h3>{volunteer ? <StatusBadge label={`Voluntário · ${volunteer.role}`} tone="success" /> : interest ? <StatusBadge label={statuses[interest.status]} tone="info" /> : null}</div>
    <p className="break-words text-sm text-muted-foreground">{item.description}</p><p className="break-words text-xs text-muted-foreground">Responsável: {item.leaderName || "A definir"}</p><div className="flex flex-wrap gap-2">{item.openRoles.map(role => <StatusBadge key={role} label={role} />)}</div>
    {!volunteer && <Button className="mt-auto self-start" type="button" size="sm" disabled={manager.busy || interest?.status === "new" || interest?.status === "conversation" || interest?.status === "integrated"} onClick={() => void manager.run("ministry.interest", {ministryId: item.id})}>{interest?.status === "new" || interest?.status === "conversation" ? "Interesse enviado" : interest?.status === "integrated" ? "Integrado" : "Quero servir"}</Button>}
  </article>;
}

export default function MemberActivitiesClient({ initialData, initialNow = 0, showMinistries = true }: { initialData: ActivitySnapshot; birthday?: string; initialNow?: number; showMinistries?:boolean }) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const manager = useActivityData(initialData, "member");
  const { data, busy } = manager;
  const assignments = data.assignments.slice().sort((a, b) => a.startAt.localeCompare(b.startAt));
  const assignmentLabels = { pending: "Aguardando resposta", confirmed: "Confirmada", replacement: "Substituição solicitada", cancelled: "Cancelada" };
  const registrationLabels = { confirmed: "Inscrição confirmada", waiting: "Na lista de espera", cancelled: "Inscrição cancelada" };
  const visibleEvents = data.events.filter(event => event.status === "published" || data.registrations.some(row => row.eventId === event.id));
  return <section aria-label="Atividades do membro" className="space-y-6">

    <ActivityFeedback busy={busy} feedback={manager.feedback} />
    <div className="grid items-start gap-6 xl:grid-cols-2">
{(data.volunteers.some(person => person.active) || assignments.length > 0) && <Card id="member-serving" className="min-w-0 xl:col-span-2"><CardHeader><CardTitle>Minhas escalas</CardTitle><CardDescription>Confirme sua participação ou solicite uma substituição à liderança.</CardDescription></CardHeader><CardContent className="space-y-4">{!assignments.length && <p className="text-sm text-muted-foreground">Nenhuma escala atribuída.</p>}{<PaginatedList items={assignments} label="Minhas escalas">{pageItems => <div className="space-y-3">{pageItems.map(assignment => <article key={assignment.id} className="space-y-3 rounded-2xl border p-4"><h3 className="font-semibold">{data.ministries.find(item => item.id === assignment.ministryId)?.name || "Ministério"} · {assignment.role}</h3><p className="text-sm text-muted-foreground">{formatActivityDate(assignment.startAt)} até {formatActivityDate(assignment.endAt)}</p><StatusBadge label={assignmentLabels[assignment.status]} tone={assignment.status === "confirmed" ? "success" : "neutral"} /><p className="text-sm">{assignment.notes}</p>{assignment.status !== "cancelled" && new Date(assignment.endAt).getTime() > now && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || assignment.status === "confirmed"} onClick={() => void manager.run("assignment.respond", { id: assignment.id, status: "confirmed" })}>Confirmar participação</Button><Button size="sm" variant="outline" disabled={busy || assignment.status === "replacement"} onClick={() => void manager.run("assignment.respond", { id: assignment.id, status: "replacement" })}>Solicitar substituição</Button></div>}</article>)}</div>}</PaginatedList>}</CardContent></Card>}
      <Card id="member-events" className="min-w-0 xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5 text-primary" />Meus eventos</CardTitle><CardDescription>Inscrições gratuitas pelo portal e reservas de eventos pagos pela loja.</CardDescription></CardHeader><CardContent className="space-y-4">{!visibleEvents.length && <p className="text-sm text-muted-foreground">Nenhum evento disponível no momento.</p>}{<PaginatedList items={visibleEvents} label="Meus eventos">{pageItems => <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{pageItems.map(event => {
        const registration = data.registrations.find(row => row.eventId === event.id);
        const active = registration && registration.status !== "cancelled";
        const ended = new Date(event.endAt).getTime() < now;
        const paid = event.admission && event.admission !== "free";
        return <article key={event.id} className="space-y-3 rounded-2xl border p-4"><CatalogPhoto src={event.imageUrl} alt={event.title} /><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{event.title}</h3><StatusBadge label={event.status === "cancelled" ? "Evento cancelado" : event.admission==="paid_members"?"Pago — exclusivo de membros da igreja":paid?"Pago — aberto ao público":"Gratuito"} tone={event.status === "cancelled" ? "warning" : "info"} /></div><p className="text-sm text-muted-foreground">{event.description}</p><p className="text-sm">{formatActivityDate(event.startAt)} · {event.location}</p><p className="text-xs text-muted-foreground">{event.registrations}/{event.capacity} vagas ocupadas ou reservadas · {event.waiting} na espera</p>{paid&&<p className="text-sm">{formatMoney(event.priceCents??0)} · reserva pela loja, sem pagamento online.</p>}{event.admission==="paid_members"&&<p className="text-xs text-muted-foreground">Exige vínculo com a igreja reconhecido pela administração; o cadastro na plataforma não é suficiente.</p>}
          {registration && <div className="space-y-2"><StatusBadge label={registrationLabels[registration.status]} tone={registration.status === "confirmed" ? "success" : "neutral"} />{registration.status === "confirmed" && <p className="break-all rounded-xl bg-muted/50 p-3 font-mono text-sm">Confirmação: {registration.confirmationCode}</p>}{registration.checkedInAt && <p className="text-xs text-emerald-700">Check-in realizado em {formatActivityDate(registration.checkedInAt)}</p>}</div>}
          {event.status === "published" && !ended && (paid?<Button asChild size="sm"><Link href="/loja">Ver reserva na loja</Link></Button>:<Button size="sm" variant={active ? "outline" : "default"} disabled={busy || Boolean(registration?.checkedInAt)} onClick={() => { if (active && !window.confirm(`Cancelar sua inscrição em ${event.title}?`)) return; void manager.run(active ? "registration.cancel" : "event.register", active ? { id: registration.id } : { eventId: event.id }); }}>{active ? "Cancelar inscrição" : event.registrations >= event.capacity ? "Entrar na lista de espera" : "Inscrever-me"}</Button>)}
          <EventInteractions event={event} manager={manager} now={now}/>
        </article>;
      })}</div>}</PaginatedList>}</CardContent></Card>
      <Card id="member-ebd" className="min-w-0 xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" />Minha EBD</CardTitle><CardDescription>Matricule-se nas turmas disponíveis e acompanhe suas aulas.</CardDescription></CardHeader><CardContent className="space-y-4">{!data.classes.filter(item => !item.archived).length && <p className="text-sm text-muted-foreground">Nenhuma turma disponível no momento.</p>}{<PaginatedList items={data.classes.filter(item => !item.archived)} label="Turmas" alwaysShow>{pageItems => <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">{pageItems.map(item => <MemberClass key={item.id} item={item} manager={manager} now={now} />)}</div>}</PaginatedList>}</CardContent></Card>
      {showMinistries && (
      <Card id="member-ministries" className="min-w-0 xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><HeartHandshake className="h-5 w-5 text-primary" />Meus ministérios</CardTitle></CardHeader><CardContent className="space-y-4">{!data.ministries.filter(item => !item.archived).length && <p className="text-sm text-muted-foreground">Nenhum ministério disponível no momento.</p>}{<PaginatedList items={data.ministries.filter(item => !item.archived)} label="Ministérios" alwaysShow>{pageItems => <div className="grid items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">{pageItems.map(item => <MemberMinistry key={item.id} item={item} manager={manager} />)}</div>}</PaginatedList>}</CardContent></Card>
      )}
    </div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" />Minha agenda</CardTitle><CardDescription>Próximos 90 dias, com atividades visíveis para você. Horários de Brasília.</CardDescription></CardHeader><CardContent className="space-y-5">
      {!data.calendar.length && <p className="text-sm text-muted-foreground">Nenhuma atividade no período.</p>}
      <PaginatedList items={data.calendar} label="Minha agenda">{pageItems => <div className="grid gap-3 md:grid-cols-2">{pageItems.map(item => <article key={item.id} className="rounded-xl border p-4"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{item.title}</p><StatusBadge label={item.category} tone="info" /></div><p className="text-sm text-muted-foreground">{formatActivityDate(item.startAt)}</p><p className="mt-1 text-sm">{item.details}</p></article>)}</div>}</PaginatedList>
    </CardContent></Card>
  </section>;
}
