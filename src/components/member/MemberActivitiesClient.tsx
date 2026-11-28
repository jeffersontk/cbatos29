"use client";

import PaginatedList from "@/components/common/PaginatedList";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/commerce/money";
import { BookOpen, CalendarDays, HeartHandshake, RefreshCw, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { ActivityFeedback, ActivityField, ActivityInput, formatActivityDate, useActivityData } from "@/components/activities/ActivityControls";
import type { ActivityManager } from "@/components/activities/ActivityControls";
import type { ActivitySnapshot, EbdClassRecord, MinistryRecord } from "@/lib/activities/types";

function MemberClass({ item, manager, now }: { item: EbdClassRecord; manager: ActivityManager; now: number }) {
  const enrolled = manager.data.enrollments.some(row => row.classId === item.id && row.status === "active");
  const lessons = manager.data.lessons.filter(lesson => lesson.classId === item.id && !lesson.cancelled).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const materials = manager.data.materials.filter(material => material.classId === item.id);
  const attendance = manager.data.attendance.filter(record => lessons.some(lesson => lesson.id === record.lessonId));
  const recordedLessons = lessons.filter(lesson => new Date(lesson.startAt).getTime() <= now);
  const present = attendance.filter(record => record.present && recordedLessons.some(lesson => lesson.id === record.lessonId)).length;

  async function checkin(event: FormEvent<HTMLFormElement>, lessonId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = String(new FormData(form).get("code") ?? "").trim();
    if (await manager.run("lesson.checkin", { lessonId, code })) form.reset();
  }

  return <article className="space-y-4 rounded-2xl border p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{item.name}</h3><p className="text-sm text-muted-foreground">{item.teacherName || "Professor a definir"} · {item.room}</p></div><StatusBadge label={enrolled ? "Matrícula ativa" : `${Math.max(0, item.capacity - item.enrolled)} vagas`} tone={enrolled ? "success" : "info"} /></div>
    <p className="text-sm text-muted-foreground">{item.description}</p>
    <Button variant={enrolled ? "outline" : "default"} size="sm" disabled={manager.busy || item.archived || (!enrolled && item.enrolled >= item.capacity)} onClick={() => {
      if (enrolled && !window.confirm(`Cancelar sua matrícula em ${item.name}?`)) return;
      void manager.run(enrolled ? "class.unenroll" : "class.enroll", { classId: item.id });
    }}>{enrolled ? "Cancelar matrícula" : "Matricular-me"}</Button>
    {enrolled && <>
      <p className="text-xs text-muted-foreground">Presenças: {present}/{recordedLessons.length} aula(s) iniciada(s). {recordedLessons.length ? `${Math.round(100 * present / recordedLessons.length)}% de frequência.` : "A frequência aparecerá após as primeiras aulas."}</p>
      <div className="space-y-3"><h4 className="text-sm font-medium">Aulas e presença</h4>
        {!lessons.length && <p className="text-sm text-muted-foreground">O professor ainda não agendou aulas.</p>}
        {<PaginatedList items={lessons} label="Aulas">{pageItems => <div className="space-y-3">{pageItems.map(lesson => {
          const record = attendance.find(row => row.lessonId === lesson.id);
          const inWindow = lesson.checkinOpen && now >= new Date(lesson.startAt).getTime() - 15 * 60000 && now <= new Date(lesson.endAt).getTime();
          return <div key={lesson.id} className="space-y-2 rounded-xl bg-muted/40 p-3"><p className="text-sm font-medium">{lesson.title}</p><p className="text-xs text-muted-foreground">{formatActivityDate(lesson.startAt)}</p><StatusBadge label={record ? record.present ? "Presente" : "Ausência registrada" : "Presença não registrada"} tone={record?.present ? "success" : "neutral"} />
            {!record && inWindow && <form onSubmit={event => void checkin(event, lesson.id)} className="flex flex-wrap items-end gap-2"><ActivityInput label="Código informado pelo professor" name="code" required maxLength={100} /><Button size="sm" disabled={manager.busy}>Confirmar presença</Button></form>}
          </div>;
        })}</div>}</PaginatedList>}
      </div>
      <div className="space-y-2"><h4 className="text-sm font-medium">Materiais da turma</h4>{!materials.length && <p className="text-sm text-muted-foreground">Nenhum material disponível.</p>}{<PaginatedList items={materials} label="Materiais">{pageItems => <div className="space-y-3">{pageItems.map(material => <a key={material.id} className="block break-words rounded-xl border p-3 text-sm font-medium text-primary underline" href={`/api/activities/materials/${encodeURIComponent(material.id)}`} download>{material.name} <span className="font-normal text-muted-foreground">({Math.ceil(material.bytes / 1024)} KB)</span></a>)}</div>}</PaginatedList>}</div>
    </>}
  </article>;
}

function MemberMinistry({ item, manager, draft, onDraftChange }: { item: MinistryRecord; manager: ActivityManager; draft?: string; onDraftChange: (value: string) => void }) {
  const interest = manager.data.interests.find(row => row.ministryId === item.id);
  const volunteer = manager.data.volunteers.find(row => row.ministryId === item.id && row.active);
  const availability = draft ?? interest?.availability ?? "";
  const statuses = { new: "Interesse enviado", conversation: "Em conversa", integrated: "Integrado", declined: "Interesse encerrado" };
  return <article className="space-y-3 rounded-2xl border p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{item.name}</h3>{volunteer ? <StatusBadge label={`Voluntário · ${volunteer.role}`} tone="success" /> : interest ? <StatusBadge label={statuses[interest.status]} tone="info" /> : null}</div>
    <p className="text-sm text-muted-foreground">{item.description}</p><p className="text-xs text-muted-foreground">Responsável: {item.leaderName || "A definir"}</p><div className="flex flex-wrap gap-2">{item.openRoles.map(role => <StatusBadge key={role} label={role} />)}</div>
    {!volunteer && <form onSubmit={event => { event.preventDefault(); void manager.run("ministry.interest", { ministryId: item.id, availability }); }} className="space-y-3"><ActivityField label="Sua disponibilidade"><textarea value={availability} onChange={event => onDraftChange(event.target.value)} name="availability" required maxLength={1000} className="min-h-20 w-full rounded-md border bg-background p-3 text-sm" placeholder="Dias, horários e como gostaria de servir" /></ActivityField><Button size="sm" disabled={manager.busy}>{interest ? "Atualizar interesse" : "Quero servir"}</Button></form>}
  </article>;
}

export default function MemberActivitiesClient({ initialData, birthday, initialNow = 0 }: { initialData: ActivitySnapshot; birthday: string; initialNow?: number }) {
  const [now, setNow] = useState(initialNow);
  const [ministryDrafts, setMinistryDrafts] = useState<Record<string, string>>({});
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const manager = useActivityData(initialData, "member");
  const { data, busy } = manager;
  const assignments = data.assignments.slice().sort((a, b) => a.startAt.localeCompare(b.startAt));
  const assignmentLabels = { pending: "Aguardando resposta", confirmed: "Confirmada", replacement: "Substituição solicitada", cancelled: "Cancelada" };
  const registrationLabels = { confirmed: "Inscrição confirmada", waiting: "Na lista de espera", cancelled: "Inscrição cancelada" };
  const visibleEvents = data.events.filter(event => event.status === "published" || data.registrations.some(row => row.eventId === event.id));
  return <section aria-label="Atividades do membro" className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-semibold">Minha participação</h2><p className="text-sm text-muted-foreground">Ensino, eventos, ministérios e agenda da comunidade.</p></div><Button size="sm" variant="outline" disabled={busy} onClick={() => void manager.refresh()}><RefreshCw className="h-4 w-4" />Atualizar atividades</Button></div>
    <ActivityFeedback busy={busy} feedback={manager.feedback} />
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card id="member-ebd"><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" />Minha EBD</CardTitle><CardDescription>Matricule-se nas turmas disponíveis e acompanhe suas aulas.</CardDescription></CardHeader><CardContent className="space-y-4">{!data.classes.filter(item => !item.archived).length && <p className="text-sm text-muted-foreground">Nenhuma turma disponível no momento.</p>}{<PaginatedList items={data.classes.filter(item => !item.archived)} label="Turmas">{pageItems => <div className="space-y-3">{pageItems.map(item => <MemberClass key={item.id} item={item} manager={manager} now={now} />)}</div>}</PaginatedList>}</CardContent></Card>
      <Card id="member-events"><CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5 text-primary" />Meus eventos</CardTitle><CardDescription>Inscrições gratuitas pelo portal e reservas de eventos pagos pela loja.</CardDescription></CardHeader><CardContent className="space-y-4">{!visibleEvents.length && <p className="text-sm text-muted-foreground">Nenhum evento disponível no momento.</p>}{<PaginatedList items={visibleEvents} label="Meus eventos">{pageItems => <div className="space-y-3">{pageItems.map(event => {
        const registration = data.registrations.find(row => row.eventId === event.id);
        const active = registration && registration.status !== "cancelled";
        const ended = new Date(event.endAt).getTime() < now;
        const paid = event.admission && event.admission !== "free";
        return <article key={event.id} className="space-y-3 rounded-2xl border p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{event.title}</h3><StatusBadge label={event.status === "cancelled" ? "Evento cancelado" : event.admission==="paid_members"?"Pago — exclusivo de membros da igreja":paid?"Pago — aberto ao público":"Gratuito"} tone={event.status === "cancelled" ? "warning" : "info"} /></div><p className="text-sm text-muted-foreground">{event.description}</p><p className="text-sm">{formatActivityDate(event.startAt)} · {event.location}</p><p className="text-xs text-muted-foreground">{event.registrations}/{event.capacity} vagas ocupadas ou reservadas · {event.waiting} na espera</p>{paid&&<p className="text-sm">{formatMoney(event.priceCents??0)} · reserva pela loja, sem pagamento online.</p>}{event.admission==="paid_members"&&<p className="text-xs text-muted-foreground">Exige vínculo com a igreja reconhecido pela administração; o cadastro na plataforma não é suficiente.</p>}
          {registration && <div className="space-y-2"><StatusBadge label={registrationLabels[registration.status]} tone={registration.status === "confirmed" ? "success" : "neutral"} />{registration.status === "confirmed" && <p className="break-all rounded-xl bg-muted/50 p-3 font-mono text-sm">Confirmação: {registration.confirmationCode}</p>}{registration.checkedInAt && <p className="text-xs text-emerald-700">Check-in realizado em {formatActivityDate(registration.checkedInAt)}</p>}</div>}
          {event.status === "published" && !ended && (paid?<Button asChild size="sm"><Link href="/loja">Ver reserva na loja</Link></Button>:<Button size="sm" variant={active ? "outline" : "default"} disabled={busy || Boolean(registration?.checkedInAt)} onClick={() => { if (active && !window.confirm(`Cancelar sua inscrição em ${event.title}?`)) return; void manager.run(active ? "registration.cancel" : "event.register", active ? { id: registration.id } : { eventId: event.id }); }}>{active ? "Cancelar inscrição" : event.registrations >= event.capacity ? "Entrar na lista de espera" : "Inscrever-me"}</Button>)}
        </article>;
      })}</div>}</PaginatedList>}</CardContent></Card>
      <Card id="member-ministries"><CardHeader><CardTitle className="flex items-center gap-2"><HeartHandshake className="h-5 w-5 text-primary" />Meus ministérios</CardTitle></CardHeader><CardContent className="space-y-4">{!data.ministries.filter(item => !item.archived).length && <p className="text-sm text-muted-foreground">Nenhum ministério disponível no momento.</p>}{<PaginatedList items={data.ministries.filter(item => !item.archived)} label="Ministérios">{pageItems => <div className="space-y-3">{pageItems.map(item => <MemberMinistry key={item.id} item={item} manager={manager} draft={ministryDrafts[item.id]} onDraftChange={value => setMinistryDrafts(current => ({ ...current, [item.id]: value }))} />)}</div>}</PaginatedList>}</CardContent></Card>
      <Card id="member-serving"><CardHeader><CardTitle>Minhas escalas</CardTitle><CardDescription>Confirme sua participação ou solicite uma substituição à liderança.</CardDescription></CardHeader><CardContent className="space-y-4">{!assignments.length && <p className="text-sm text-muted-foreground">Nenhuma escala atribuída.</p>}{<PaginatedList items={assignments} label="Minhas escalas">{pageItems => <div className="space-y-3">{pageItems.map(assignment => <article key={assignment.id} className="space-y-3 rounded-2xl border p-4"><h3 className="font-semibold">{data.ministries.find(item => item.id === assignment.ministryId)?.name || "Ministério"} · {assignment.role}</h3><p className="text-sm text-muted-foreground">{formatActivityDate(assignment.startAt)} até {formatActivityDate(assignment.endAt)}</p><StatusBadge label={assignmentLabels[assignment.status]} tone={assignment.status === "confirmed" ? "success" : "neutral"} /><p className="text-sm">{assignment.notes}</p>{assignment.status !== "cancelled" && new Date(assignment.endAt).getTime() > now && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || assignment.status === "confirmed"} onClick={() => void manager.run("assignment.respond", { id: assignment.id, status: "confirmed" })}>Confirmar participação</Button><Button size="sm" variant="outline" disabled={busy || assignment.status === "replacement"} onClick={() => void manager.run("assignment.respond", { id: assignment.id, status: "replacement" })}>Solicitar substituição</Button></div>}</article>)}</div>}</PaginatedList>}</CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" />Minha agenda</CardTitle><CardDescription>Próximos 90 dias, com atividades visíveis para você. Horários de Brasília.</CardDescription></CardHeader><CardContent className="space-y-5"><div className="space-y-2 rounded-xl bg-muted/30 p-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.birthdayVisible} disabled={busy || (!data.birthdayVisible && !/^\d{4}-\d{2}-\d{2}$/.test(birthday))} onChange={event => void manager.run("calendar.birthday", { visible: event.target.checked })} />Mostrar meu aniversário na agenda dos membros</label><p className="text-xs text-muted-foreground">Apenas dia e mês, sem idade e sem publicação na agenda pública. Para participar, informe seu aniversário no perfil no formato AAAA-MM-DD.</p></div>
      {!data.calendar.length && <p className="text-sm text-muted-foreground">Nenhuma atividade no período.</p>}
      <PaginatedList items={data.calendar} label="Minha agenda">{pageItems => <div className="grid gap-3 md:grid-cols-2">{pageItems.map(item => <article key={item.id} className="rounded-xl border p-4"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{item.title}</p><StatusBadge label={item.category} tone="info" /></div><p className="text-sm text-muted-foreground">{formatActivityDate(item.startAt)}</p><p className="mt-1 text-sm">{item.details}</p></article>)}</div>}</PaginatedList>
    </CardContent></Card>
  </section>;
}
