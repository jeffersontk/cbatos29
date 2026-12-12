"use client";
import {useQueryState} from "@/hooks/useQueryState";
import TrackedForm, {confirmDraftDiscard} from "@/components/common/TrackedForm";

import { useRef, useState, type FormEvent } from "react";
import { CalendarDays, ClipboardCheck, Clock3, MapPin, Plus, Ticket } from "lucide-react";

import {
  ActivityFeedback, ActivityField, ActivityInput, ActivitySelect, formatActivityDate,
  isoFromLocal, localFromIso, useActivityData,
} from "@/components/activities/ActivityControls";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import KpiCard from "@/components/dashboard/KpiCard";
import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ActivitySnapshot, EventRecord, EventRegistrationRecord } from "@/lib/activities/types";
import type { CommerceSnapshot } from "@/lib/commerce/types";
import { formatMoney, priceToCents } from "@/lib/commerce/money";
import EventCommerceOperations from "@/components/commerce/EventCommerceOperations";

type Manager = ReturnType<typeof useActivityData>;
const eventLabels = { draft: "Rascunho", published: "Publicado", cancelled: "Cancelado" };
const registrationLabels = { confirmed: "Confirmada", waiting: "Em espera", cancelled: "Cancelada" };
const admissionLabels = {free:"Gratuito",paid_public:"Pago — aberto ao público",paid_members:"Pago — membros da igreja"};

function EventForm({ manager, record, onClose }: { manager: Manager; record?: EventRecord; onClose: () => void }) {
  const [admission, setAdmission] = useState(record?.admission ?? "free");
  const [visibility, setVisibility] = useState(record?.visibility ?? "members");
  async function save(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const fields = new FormData(submission.currentTarget);
    const startAt = isoFromLocal(String(fields.get("startAt")));
    const endAt = isoFromLocal(String(fields.get("endAt")));
    if (!startAt || !endAt || startAt >= endAt) {
      manager.showError("O término deve ser posterior ao início.");
      return;
    }
    const priceCents = admission === "free" ? 0 : priceToCents(String(fields.get("price")));
    if (priceCents === null || (admission !== "free" && priceCents <= 0)) { manager.showError("Informe um preço válido para o evento pago."); return; }
    const result = await manager.run("event.save", {
      event: {
        id: record?.id,
        title: String(fields.get("title")).trim(),
        description: String(fields.get("description")).trim(),
        location: String(fields.get("location")).trim(),
        startAt,
        endAt,
        capacity: Number(fields.get("capacity")),
        status: fields.get("status"),
        visibility: admission === "paid_public" ? "public" : visibility,
        admission,
        priceCents,
        ...(manager.data.canAssignEventResponsible && (record || fields.get("responsibleId")) ? {responsibleId:fields.get("responsibleId") || null} : {}),
      },
    });
    if (result) onClose();
  }

  return (
    <TrackedForm onSubmit={save} className="space-y-4">
      <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">
        <ActivityInput label="Título" name="title" defaultValue={record?.title} required />
        <ActivityInput label="Local" name="location" defaultValue={record?.location} required />
        <ActivityInput label="Início" name="startAt" type="datetime-local" defaultValue={record ? localFromIso(record.startAt) : ""} required />
        <ActivityInput label="Término" name="endAt" type="datetime-local" defaultValue={record ? localFromIso(record.endAt) : ""} required />
        <ActivityInput label="Capacidade" name="capacity" type="number" min={1} max={100_000} defaultValue={record?.capacity ?? 30} required />
        <ActivityField label="Modalidade de participação">
          <ActivitySelect name="admission" value={admission} onChange={event=>{const value=event.target.value as typeof admission;setAdmission(value);if(value==="paid_public")setVisibility("public");}}>
            <option value="free">Gratuito</option><option value="paid_public">Pago — aberto ao público</option><option value="paid_members">Pago — somente membros reconhecidos da igreja</option>
          </ActivitySelect>
        </ActivityField>
        {admission!=="free"&&<ActivityInput label="Preço da participação (R$)" name="price" inputMode="decimal" defaultValue={((record?.priceCents??0)/100).toFixed(2)} required/>}
        <ActivityField label="Visibilidade do anúncio">
          <ActivitySelect name="visibility" value={visibility} disabled={admission==="paid_public"} onChange={event=>setVisibility(event.target.value as typeof visibility)}>
            <option value="members">Usuários cadastrados</option>
            <option value="public">Público</option>
          </ActivitySelect>
        </ActivityField>
        <ActivityField label="Publicação">
          <ActivitySelect name="status" defaultValue={record?.status ?? "draft"}>
            <option value="draft" disabled={!!record?.registrations}>Rascunho</option>
            <option value="published">Publicado</option>
          </ActivitySelect>
        </ActivityField>
        {manager.data.canAssignEventResponsible && <ActivityField label="Responsável pelo evento"><ActivitySelect name="responsibleId" defaultValue={record?.responsibleId ?? ""}><option value="">{record ? "Sem responsável atribuído" : "Criador do evento"}</option>{manager.data.eventResponsibleCandidates?.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</ActivitySelect></ActivityField>}
        <ActivityField label="Descrição">
          <Textarea name="description" defaultValue={record?.description} rows={3} />
        </ActivityField>
      </fieldset>
      <p className="text-xs text-muted-foreground">Datas no horário de Brasília.</p>
      <p className="text-xs text-muted-foreground">Evento exclusivo exige vínculo de membro da igreja verificado pela administração. Reservas pagas não processam pagamento online nesta etapa.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={()=>{if(confirmDraftDiscard("[data-event-editor]"))onClose();}} disabled={manager.busy}>Voltar</Button>
        <Button disabled={manager.busy}>Salvar evento</Button>
      </div>
    </TrackedForm>
  );
}

function EventRegistrations({ manager, record }: { manager: Manager; record: EventRecord }) {
  const [filter, setFilter] = useState("current");
  const allRegistrations = manager.data.registrations.filter((row) => row.eventId === record.id);
  const waiting = allRegistrations.filter((row) => row.status === "waiting");
  const positions = new Map(waiting.map((row, index) => [row.id, index + 1]));
  const registrations = allRegistrations.filter((row) =>
    filter === "all" || (filter === "current" ? row.status !== "cancelled" : row.status === filter)
  );
  const confirmedCheckins = allRegistrations.filter((row) => row.status === "confirmed" && row.checkedInAt).length;

  async function checkIn(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const form = submission.currentTarget;
    const code = String(new FormData(form).get("code")).trim();
    if (await manager.run("event.checkin", { eventId: record.id, code })) form.reset();
  }

  async function cancelRegistration(registration: EventRegistrationRecord) {
    if (!window.confirm(`Cancelar a inscrição de ${registration.memberName}?`)) return;
    await manager.run("registration.cancel", { id: registration.id });
  }

  return (
    <section aria-label="Inscrições e check-in" className="space-y-4 border-t pt-4">
      {record.status === "published" && (
        <TrackedForm onSubmit={checkIn} className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <p className="flex items-center gap-2 font-semibold"><ClipboardCheck className="size-4 text-primary" /> Check-in</p>
          <p className="text-sm text-muted-foreground">Use o código da inscrição confirmada de uma hora antes do início até o término.</p>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <ActivityInput label="Código da inscrição" name="code" autoComplete="off" spellCheck={false} maxLength={40} required disabled={manager.busy} />
            <Button disabled={manager.busy}>Registrar presença</Button>
          </div>
        </TrackedForm>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold">Inscrições</h3>
          <p className="text-sm text-muted-foreground">{record.registrations} vagas ocupadas · {record.waiting} em espera · {confirmedCheckins} check-ins das inscrições abaixo</p>
        </div>
        <ActivityField label="Exibir inscrições">
          <ActivitySelect value={filter} onChange={(change) => setFilter(change.target.value)}>
            <option value="current">Atuais</option>
            <option value="confirmed">Confirmadas</option>
            <option value="waiting">Lista de espera</option>
            <option value="cancelled">Canceladas</option>
            <option value="all">Todas</option>
          </ActivitySelect>
        </ActivityField>
      </div>
      {registrations.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma inscrição neste filtro.</p>}
      <PaginatedList items={registrations} label="Inscrições" resetKey={`${record.id}:${filter}`}>{(pageItems) => (
        <ul className="space-y-2">
          {pageItems.map((registration) => (
            <li key={registration.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
              <div>
                <p className="font-medium">{registration.memberName}</p>
                <p className="text-xs text-muted-foreground">
                  {registration.checkedInAt
                    ? `Check-in em ${formatActivityDate(registration.checkedInAt)}`
                    : `Inscrição em ${formatActivityDate(registration.createdAt)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={registration.status === "waiting" ? `${positions.get(registration.id)}º na espera` : registrationLabels[registration.status]} tone={registration.status === "confirmed" ? "success" : registration.status === "waiting" ? "warning" : "neutral"} />
                {registration.checkedInAt && <StatusBadge label="Presença registrada" tone="success" />}
                {record.status !== "cancelled" && registration.status !== "cancelled" && !registration.checkedInAt && (
                  <Button type="button" size="sm" variant="outline" disabled={manager.busy} aria-label={`Cancelar inscrição de ${registration.memberName}`} onClick={() => cancelRegistration(registration)}>Cancelar inscrição</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}</PaginatedList>
    </section>
  );
}

function EventEditor({ manager, record, onClose, commerceData }: { manager: Manager; record?: EventRecord; onClose: () => void; commerceData?:CommerceSnapshot }) {
  const [editing, setEditing] = useState(false);

  async function cancelEvent() {
    if (!record || !window.confirm(`Cancelar o evento ${record.title} e suas inscrições?`)) return;
    await manager.run("event.cancel", { id: record.id });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{record?.title ?? "Novo evento"}</DialogTitle>
        <DialogDescription>{record ? `${formatActivityDate(record.startAt)} · ${record.location}` : "Defina data, local, capacidade e modalidade de participação."}</DialogDescription>
      </DialogHeader>
      <div className="sticky top-0 z-10"><ActivityFeedback busy={manager.busy} feedback={manager.feedback} /></div>
      {!record || editing ? <EventForm manager={manager} record={record} onClose={record ? () => setEditing(false) : onClose} /> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={eventLabels[record.status]} tone={record.status === "published" ? "success" : "neutral"} />
            <StatusBadge label={record.visibility === "public" ? "Anúncio público" : "Área cadastrada"} tone="info" />
            <StatusBadge label={admissionLabels[record.admission??"free"]} tone="info"/>
            {(record.priceCents??0)>0&&<span className="text-sm">{formatMoney(record.priceCents??0)}</span>}
          </div>
          {record.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{record.description}</p>}
          {record.status !== "cancelled" && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={manager.busy} onClick={() => setEditing(true)}>Editar evento</Button>
              <Button variant="outline" className="text-destructive" disabled={manager.busy} onClick={cancelEvent}>Cancelar evento</Button>
            </div>
          )}
          <EventRegistrations manager={manager} record={record} />
          {commerceData&&<EventCommerceOperations initialData={commerceData} eventId={record.id}/>}
        </>
      )}
    </>
  );
}

export default function EventsManagementClient({ initialData, commerceData }: { initialData: ActivitySnapshot; commerceData?:CommerceSnapshot }) {
  const manager = useActivityData(initialData);
  const [selected,setSelected]=useQueryState("event");
  const [status, setStatus] = useState("all");
  const trigger = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLSelectElement>(null);
  const events = manager.data.events.filter(event=>event.canManage);
  const published = events.filter((record) => record.status === "published");
  const visible = events.filter((record) => status === "all" || record.status === status);
  const selectedEvent = events.find((record) => record.id === selected);
  const showEditor = selected === "new" || !!selectedEvent;

  function openEditor(id: string, target: HTMLButtonElement) {
    trigger.current = target;
    manager.clearFeedback();
    setSelected(id);
  }

  return (
    <DashboardLayout title="Eventos e inscrições" subtitle="Organize eventos gratuitos, pagos públicos e exclusivos da igreja. A cobrança online será integrada depois."
      actions={[{ label: "Abrir calendário", href: "/portal/agenda/gestao", variant: "outline" }]}
    >
      <section className="kpi-grid" aria-label="Resumo de eventos">
        <KpiCard title="Eventos publicados" value={String(published.length)} helper="Disponíveis conforme a visibilidade escolhida." icon={CalendarDays} />
        <KpiCard title="Vagas ocupadas" value={String(published.reduce((sum, record) => sum + record.registrations, 0))} helper="Inscrições e reservas em eventos publicados." icon={Ticket} />
        <KpiCard title="Lista de espera" value={String(published.reduce((sum, record) => sum + record.waiting, 0))} helper="Aguardando vagas por ordem de inscrição." icon={Clock3} />
      </section>
      {!showEditor && <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Eventos</CardTitle>
            <CardDescription className="mt-1">{visible.length} {visible.length === 1 ? "evento" : "eventos"}</CardDescription>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <ActivityField label="Publicação">
              <ActivitySelect ref={filterRef} value={status} onChange={(change) => setStatus(change.target.value)}>
                <option value="all">Todos</option>
                <option value="published">Publicados</option>
                <option value="draft">Rascunhos</option>
                <option value="cancelled">Cancelados</option>
              </ActivitySelect>
            </ActivityField>
            <Button disabled={manager.busy} onClick={(click) => openEditor("new", click.currentTarget)}><Plus /> Novo evento</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!visible.length && <p className="text-sm text-muted-foreground sm:col-span-2">{events.length ? "Nenhum evento neste filtro." : "Crie um evento para começar a receber inscrições."}</p>}
          <PaginatedList items={visible} label="Eventos" resetKey={status}>{(pageItems) => (
            <div className="grid gap-3 sm:grid-cols-2">
              {pageItems.map((record) => (
                <article key={record.id} className="flex flex-col gap-3 rounded-xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="break-words font-semibold">{record.title}</h2>
                    <StatusBadge label={eventLabels[record.status]} tone={record.status === "published" ? "success" : "neutral"} />
                    <StatusBadge label={admissionLabels[record.admission??"free"]} tone="info"/>
                  </div>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0" aria-hidden="true" /> {formatActivityDate(record.startAt)}</p>
                    <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0" aria-hidden="true" /> {record.location}</p>
                    <p>{record.registrations} de {record.capacity} vagas ocupadas</p>
                    {record.waiting > 0 && <p>{record.waiting} na lista de espera</p>}
                  </div>
                  <Button size="sm" variant="outline" className="mt-auto self-start" disabled={manager.busy}
                    aria-label={`Gerenciar ${record.title}`} onClick={(click) => openEditor(record.id, click.currentTarget)}>
                    Gerenciar evento
                  </Button>
                </article>
              ))}
            </div>
          )}</PaginatedList>
        </CardContent>
      </Card>
      <Dialog open={showEditor} onOpenChange={(open) => { if (!open && !manager.busy && confirmDraftDiscard("[data-event-editor]")) setSelected(""); }}>
        {showEditor && (
          <DialogContent data-event-editor className="max-h-[90dvh] w-[calc(100%_-_1rem)] overflow-auto sm:max-w-2xl" onCloseAutoFocus={(event) => {
            event.preventDefault();
            (trigger.current?.isConnected ? trigger.current : filterRef.current)?.focus();
          }}>
            <EventEditor key={selected} manager={manager} record={selectedEvent} onClose={() => setSelected("")} commerceData={commerceData}/>
          </DialogContent>
        )}
      </Dialog>
    </DashboardLayout>
  );
}
