"use client";

import { useState, type FormEvent } from "react";
import { useQueryState } from "@/hooks/useQueryState";
import Link from "next/link";
import { CalendarClock, HandHeart, UsersRound } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import KpiCard from "@/components/dashboard/KpiCard";
import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActivitySnapshot, MinistryInterestRecord, MinistryRecord, MinistryVolunteer, MinistryScheduleDraft, ServingAssignmentRecord } from "@/lib/activities/types";
import { canOpenMinistry } from "@/lib/activities/ministry-visibility";
import type { AppSession } from "@/lib/auth/session";

import { ActivityFeedback, ActivityField, ActivitySelect, formatActivityDate, useActivityData } from "./ActivityControls";
import MinistryGroupsPanel from "./MinistryGroupsPanel";
import MinistryRolesPanel from "./MinistryRolesPanel";
import { MinistryAssignmentForm, MinistryDetailsForm, MinistryVolunteerForm } from "./MinistryForms";

const interestsStatus = {
  new: { label: "Novo interesse", tone: "info" },
  conversation: { label: "Em conversa", tone: "warning" },
  integrated: { label: "Integrado", tone: "success" },
  declined: { label: "Encerrado", tone: "neutral" },
} as const;

const assignmentStatus = {
  pending: { label: "Aguardando confirmação", tone: "info" },
  confirmed: { label: "Confirmada", tone: "success" },
  replacement: { label: "Substituição solicitada", tone: "warning" },
  cancelled: { label: "Cancelada", tone: "neutral" },
} as const;

type Editor =
  | { type: "ministry"; ministry?: MinistryRecord }
  | { type: "volunteer"; volunteer?: MinistryVolunteer }
  | { type: "assignment"; assignment?: ServingAssignmentRecord; replace?: boolean };

function InterestRow({
  interest, canEdit, busy, review, status, setStatus,
}: {
  interest: MinistryInterestRecord;
  canEdit: boolean;
  busy: boolean;
  status: MinistryInterestRecord["status"];
  setStatus: (status: MinistryInterestRecord["status"]) => void;
  review: (id: string, status: MinistryInterestRecord["status"]) => Promise<unknown>;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void review(interest.id, status);
  }

  return (
    <li className="space-y-3 rounded-2xl border border-border/70 bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold">{interest.memberName}</p>
        <StatusBadge {...interestsStatus[interest.status]} />
      </div>
      <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{interest.availability}</p>
      {canEdit && interest.status !== "integrated" && (
        <form onSubmit={submit} className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
          <ActivityField label="Situação do interesse">
            <ActivitySelect value={status} onChange={(event) => setStatus(event.target.value as MinistryInterestRecord["status"])} disabled={busy}>
              {Object.entries(interestsStatus).map(([id, info]) => <option key={id} value={id}>{info.label}</option>)}
            </ActivitySelect>
          </ActivityField>
          <Button type="submit" variant="outline" disabled={busy || status === interest.status}>Salvar situação</Button>
        </form>
      )}
    </li>
  );
}

export default function MinistriesManagementClient({
  initialData, session,ministryId,
}: {
  initialData: ActivitySnapshot;
  session: AppSession;
  ministryId?:string;
}) {
  const { data, busy, feedback, run, refresh } = useActivityData(initialData);
  const [observedAt, setObservedAt] = useState(() => Date.now());
  const [selectedId, setSelectedId] = useState(ministryId??"");
  const [editor, updateEditor] = useState<Editor>();
  const [scheduleStatus, setScheduleStatus] = useQueryState("status", "upcoming");
  const [scheduleDate, setScheduleDate] = useQueryState("date");
  const [assignmentId] = useQueryState("assignment");
  const [groupId] = useQueryState("group");
  function setEditor(next: Editor | undefined) {
    if (document.querySelector('[data-ministry-editor] [data-dirty="true"]') && !window.confirm("Há alterações não salvas. Deseja descartá-las?")) return;
    updateEditor(next);
  }
  const [interestsOpen, setInterestsOpen] = useState(false);
  const [interestDrafts, setInterestDrafts] = useState<Record<string, MinistryInterestRecord["status"]>>({});
  const isAdmin = session.roles.includes("admin");
  const canAdminister = isAdmin || session.roles.includes("ministries_general_leader");
  const legacyAccess = (ministry: MinistryRecord) => canAdminister || ministry.leaderId === session.memberId;
  const ministries = data.ministries.filter(ministry=>canOpenMinistry(ministry,session));
  const selected = ministries.find((ministry) => ministry.id === selectedId)
    ?? (ministryId?undefined:ministries.find((ministry) => !ministry.archived) ?? ministries[0]);
  const hasCapabilities = Boolean(selected && [selected.canManagePeople, selected.canManageSchedule, selected.canManageSettings].some((flag) => flag !== undefined));
  const canPeople = Boolean(selected && !selected.archived && (selected.canManagePeople ?? (!hasCapabilities && legacyAccess(selected))));
  const canSchedule = Boolean(selected && !selected.archived && (selected.canManageSchedule ?? (!hasCapabilities && legacyAccess(selected))));
  const canSettings = Boolean(selected && !selected.archived && (selected.canManageSettings ?? (!hasCapabilities && legacyAccess(selected))));
  const groups = (data.ministryGroups ?? []).filter((group) => group.ministryId === selected?.id);
  const canWholeSchedule = canPeople || canAdminister || selected?.subLeaderId === session.memberId || Boolean(selected && selected.canManageSchedule === undefined && legacyAccess(selected));
  const scheduleGroups = groups.filter((group) => !group.archived && (canWholeSchedule || group.canManageSchedule));
  const leaders = data.people.filter((person) => person.roles.some((role) => role === "admin" || role === "ministries_general_leader" || role === "ministry_leader"));
  const interests = data.interests.filter((interest) => interest.ministryId === selected?.id);
  const volunteers = data.volunteers.filter((volunteer) => volunteer.ministryId === selected?.id);
  const activeVolunteers = volunteers.filter((volunteer) => volunteer.active);
  const candidates = data.people.filter((person) =>
    !volunteers.some((volunteer) => volunteer.memberId === person.id) &&
    (canAdminister || interests.some((interest) => interest.memberId === person.id)),
  );
  const assignments = data.assignments.filter((assignment) => assignment.ministryId === selected?.id)
    .sort((a, b) => {
      const pastA = Date.parse(a.endAt) < observedAt, pastB = Date.parse(b.endAt) < observedAt;
      return Number(pastA) - Number(pastB) || (pastA ? b.startAt.localeCompare(a.startAt) : a.startAt.localeCompare(b.startAt));
    });
  const visibleAssignments = assignments.filter(slot => {
    if (assignmentId) return slot.id === assignmentId;
    if (groupId && slot.groupId !== groupId) return false;
    if (scheduleDate && new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(slot.startAt)) !== scheduleDate) return false;
    if (scheduleStatus === "all") return true;
    if (scheduleStatus === "history") return Date.parse(slot.endAt) < observedAt;
    if (scheduleStatus === "upcoming") return slot.status !== "cancelled" && Date.parse(slot.endAt) >= observedAt;
    return slot.status === scheduleStatus && (scheduleStatus === "cancelled" || Date.parse(slot.endAt) >= observedAt);
  });
  const awaitingReview = interests.filter(interest=>interest.status==="new"||interest.status==="conversation").length;
  const substitutions = assignments.filter(slot=>slot.status==="replacement"&&Date.parse(slot.endAt)>observedAt).length;

  async function refreshMinistries() {
    if (await refresh()) setObservedAt(Date.now());
  }

  function closeEditor() {
    updateEditor(undefined);
  }

  async function saveMinistry(ministry: Partial<MinistryRecord>) {
    const result = await run("ministry.save", { ministry });
    if (!result) return;
    const existingIds = new Set(data.ministries.map((current) => current.id));
    const savedId = ministry.id ?? result.data.ministries.find((current) => !existingIds.has(current.id))?.id;
    if (savedId) setSelectedId(savedId);
    closeEditor();
  }

  async function archiveMinistry(ministry: MinistryRecord) {
    if (!ministry.archived && !window.confirm(`Arquivar ${ministry.name} e cancelar suas escalas futuras?`)) return;
    const result = await run("ministry.archive", { id: ministry.id, archived: !ministry.archived });
    if (result) closeEditor();
  }

  async function saveVolunteer(volunteer: Partial<MinistryVolunteer>) {
    if (await run("volunteer.save", { volunteer })) closeEditor();
  }

  async function createRole(name:string){
    if(!selected||!canPeople)return null;
    const result=await run("ministry.role.create",{id:selected.id,name});
    return result?.data.ministries.find(ministry=>ministry.id===selected.id)?.openRoles.find(role=>role===name.trim())??null;
  }

  async function saveAssignment(assignment: MinistryScheduleDraft) {
    if (await run(assignment.services?"assignment.schedule":"assignment.save", { assignment })) closeEditor();
  }

  async function cancelAssignment(assignment: ServingAssignmentRecord) {
    if (!window.confirm(`Cancelar a escala de ${assignment.memberName}?`)) return;
    if (await run("assignment.cancel", { id: assignment.id })) closeEditor();
  }

  return (
    <div className="space-y-6" data-ministry-editor>
      <section aria-label="Resumo de ministérios" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Resumo da equipe</h2>
          <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={!selected} onClick={() => setInterestsOpen(true)}>Ver interessados</Button>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <KpiCard compact title="Integrantes ativos" value={String(activeVolunteers.length)} helper="Equipe deste ministério" icon={UsersRound} />
          <KpiCard compact title="Interessados" value={String(awaitingReview)} helper="Novos ou em conversa" icon={HandHeart} />
          <KpiCard compact title="Substituições" value={String(substitutions)} helper="Escalas a remanejar" icon={CalendarClock} />
        </div>
      </section>

      <Card className="border-border/70">
        <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
          <div className="space-y-2">
            <CardTitle className="text-xl">Dados do ministério</CardTitle>
            <CardDescription>Responsáveis e informações desta equipe.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void refreshMinistries()}>Atualizar</Button>
            <Button asChild size="sm" variant="outline"><Link href="/portal/ministerios/gestao">Todos os ministérios</Link></Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ActivityFeedback busy={busy} feedback={feedback} />
          {selected ? (
            <>
              <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-background p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold">{selected.name}</h4>
                    {selected.archived && <StatusBadge label="Arquivado" />}
                  </div>
                  <p className="break-words text-sm text-muted-foreground">Responsável · {selected.leaderName}</p>{!!selected.pendingLeaderNames?.length&&<p className="break-words text-sm text-muted-foreground">Aguardando e-mail para vincular: {selected.pendingLeaderNames.join(" · ")}</p>}
                </div>
                <div aria-label="Ações do ministério" className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  {(canSettings || (canAdminister && selected.archived)) && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditor({ type: "ministry", ministry: selected })}>Editar ministério</Button>}
                  {canAdminister && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void archiveMinistry(selected)}>{selected.archived ? "Reativar ministério" : "Arquivar ministério"}</Button>}
                </div>
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              {canAdminister ? "Nenhum ministério cadastrado. Crie o primeiro e escolha um responsável." : "Nenhum ministério sob sua responsabilidade."}
            </p>
          )}
          {editor?.type === "ministry" && (
            <MinistryDetailsForm key={editor.ministry?.id ?? "new"} ministry={editor.ministry} leaders={leaders} isAdmin={canAdminister} busy={busy} save={saveMinistry} cancel={closeEditor} />
          )}
        </CardContent>
      </Card>

      {selected && (
        <>
          <Dialog open={interestsOpen} onOpenChange={setInterestsOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Interessados em {selected.name}</DialogTitle>
                <DialogDescription>Marque como integrado para adicionar a pessoa à equipe de voluntários.</DialogDescription>
              </DialogHeader>
              <div className="min-w-0 space-y-3">
                <ActivityFeedback busy={busy} feedback={feedback} />
                {interests.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum interesse registrado.</p> : (
                  <PaginatedList items={interests} label="Interesses" resetKey={selected.id} alwaysShow>{(pageItems) => (
                    <ul className="space-y-3">
                      {pageItems.map((interest) => (
                        <InterestRow key={`${interest.id}-${interest.status}`} interest={interest} status={interestDrafts[`${interest.id}-${interest.status}`] ?? interest.status} setStatus={(status) => setInterestDrafts((drafts) => ({ ...drafts, [`${interest.id}-${interest.status}`]: status }))} canEdit={canPeople} busy={busy} review={(id, status) => run("interest.review", { id, status })} />
                      ))}
                    </ul>
                  )}</PaginatedList>
                )}
              </div>
            </DialogContent>
          </Dialog>

            <Card className="border-border/70">
              <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
                <div className="space-y-2">
                  <CardTitle className="text-xl">Voluntários</CardTitle>
                  <CardDescription>{activeVolunteers.length} {activeVolunteers.length === 1 ? "vínculo ativo" : "vínculos ativos"}</CardDescription>
                </div>
                {canPeople && candidates.length > 0 && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditor({ type: "volunteer" })}>Integrar voluntário</Button>}
              </CardHeader>
              <CardContent className="space-y-4">
                {editor?.type === "volunteer" && (
                  <div className="space-y-3"><ActivityFeedback busy={busy} feedback={feedback} />
                  <MinistryVolunteerForm key={editor.volunteer?.id ?? "new"} ministry={selected} volunteer={editor.volunteer} candidates={candidates} createRole={canPeople?createRole:undefined} busy={busy} save={saveVolunteer} cancel={closeEditor} /></div>
                )}
                {volunteers.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum voluntário integrado.</p> : (
                  <PaginatedList items={volunteers} label="Voluntários" resetKey={selected.id} alwaysShow>{(pageItems) => (
                    <>
                    <div className="hidden md:block">
                      <table className="w-full table-fixed text-left text-sm">
                        <caption className="sr-only">Voluntários do ministério</caption>
                        <thead className="border-b text-muted-foreground"><tr><th scope="col" className="w-[35%] px-3 py-3 font-medium">Membro</th><th scope="col" className="px-3 py-3 font-medium">Função</th><th scope="col" className="w-28 px-3 py-3 font-medium">Situação</th>{canPeople && <th scope="col" className="w-36 px-3 py-3 text-right font-medium">Ações</th>}</tr></thead>
                        <tbody className="divide-y divide-border/70">{pageItems.map(volunteer => <tr key={volunteer.id}><th scope="row" className="break-words px-3 py-4 font-semibold">{volunteer.memberName}</th><td className="break-words px-3 py-4 text-muted-foreground">{volunteer.role}</td><td className="px-3 py-4"><StatusBadge label={volunteer.active ? "Ativo" : "Inativo"} tone={volunteer.active ? "success" : "neutral"} /></td>{canPeople && <td className="px-3 py-4 text-right"><Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setEditor({type: "volunteer", volunteer})} aria-label={`Editar vínculo de ${volunteer.memberName}`}>Editar vínculo</Button></td>}</tr>)}</tbody>
                      </table>
                    </div>
                    <ul className="space-y-3 md:hidden">
                      {pageItems.map((volunteer) => (
                        <li key={volunteer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background p-4">
                          <div className="min-w-0">
                            <p className="break-words font-semibold">{volunteer.memberName}</p>
                            <p className="text-sm text-muted-foreground">{volunteer.role}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge label={volunteer.active ? "Ativo" : "Inativo"} tone={volunteer.active ? "success" : "neutral"} />
                            {canPeople && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setEditor({ type: "volunteer", volunteer })} aria-label={`Editar vínculo de ${volunteer.memberName}`}>Editar vínculo</Button>}
                          </div>
                        </li>
                      ))}
                    </ul>
                    </>
                  )}</PaginatedList>
                )}
              </CardContent>
            </Card>

          <MinistryRolesPanel key={`roles-${selected.id}`} ministry={selected} canManage={canPeople} busy={busy} run={run}/>
          <MinistryGroupsPanel key={selected.id} ministry={selected} groups={groups} members={data.ministryGroupMembers ?? []} volunteers={activeVolunteers} leader={data.people.find((person) => person.id === selected.leaderId) ?? { id: selected.leaderId, name: selected.leaderName, roles: [] }} canManage={canPeople} busy={busy} run={run} />

          <Card className="border-border/70">
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
              <div className="space-y-2">
                <CardTitle className="text-xl">Escalas</CardTitle>
                <CardDescription>Confira confirmações e pedidos de substituição. Horários de São Paulo.</CardDescription>
              </div>
              {canSchedule && <Button type="button" size="sm" disabled={busy || activeVolunteers.length === 0} onClick={() => setEditor({ type: "assignment" })}>Nova escala</Button>}
            </CardHeader>
            <CardContent className="space-y-4">
              {canSchedule && activeVolunteers.length === 0 && <p className="text-sm text-muted-foreground">Integre um voluntário ativo para montar a primeira escala.</p>}
              {editor?.type === "assignment" && (
                <div className="space-y-3"><ActivityFeedback busy={busy} feedback={feedback} />
                <MinistryAssignmentForm key={`${editor.assignment?.id ?? "new"}-${Boolean(editor.replace)}`} ministry={selected} assignment={editor.assignment} activeVolunteers={activeVolunteers} groups={scheduleGroups} groupMembers={data.ministryGroupMembers ?? []} allowUngrouped={canWholeSchedule} replace={Boolean(editor.replace)} createRole={canPeople?createRole:undefined} busy={busy} save={saveAssignment} cancel={closeEditor} /></div>
              )}
              <ActivityFeedback busy={busy} feedback={feedback} />
              <div className="grid gap-3 sm:grid-cols-2">
                <ActivityField label="Exibir escalas"><ActivitySelect value={scheduleStatus} onChange={event => setScheduleStatus(event.target.value)}><option value="upcoming">Próximas</option><option value="pending">Aguardando confirmação</option><option value="replacement">Substituição solicitada</option><option value="confirmed">Confirmadas</option><option value="history">Histórico</option><option value="cancelled">Canceladas</option><option value="all">Todas</option></ActivitySelect></ActivityField>
                <ActivityField label="Data da escala"><input type="date" value={scheduleDate} onChange={event => setScheduleDate(event.target.value)} className="h-11 w-full rounded-md border bg-background px-3" /></ActivityField>
              </div>
              {visibleAssignments.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma escala neste filtro.</p> : (
                <PaginatedList items={visibleAssignments} label="Escalas" resetKey={`${selected.id}-${scheduleStatus}-${scheduleDate}-${assignmentId}-${groupId}`}>{(pageItems) => (
                  <ul className="grid gap-3 xl:grid-cols-2">
                    {pageItems.map((slot) => {
                      const canChange = canSchedule && (canWholeSchedule || scheduleGroups.some((group) => group.id === slot.groupId)) && slot.status !== "cancelled" && Date.parse(slot.endAt) > observedAt;
                      const canReplace = slot.status === "replacement" && activeVolunteers.some((person) => person.memberId !== slot.memberId && (!slot.groupId || (data.ministryGroupMembers ?? []).some((member) => member.groupId === slot.groupId && member.memberId === person.memberId)));
                      return (
                        <li key={slot.id} id={`assignment-${slot.id}`} className={`space-y-2 rounded-2xl border border-border/70 bg-background p-4 ${assignmentId === slot.id ? "ring-2 ring-primary" : ""}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold">{slot.memberName}</p>
                              <p className="text-sm text-muted-foreground">{slot.role}</p>
                              {slot.groupId && <p className="text-sm text-muted-foreground">Subgrupo · {groups.find((group) => group.id === slot.groupId)?.name ?? "Indisponível"}</p>}
                            </div>
                            <StatusBadge {...assignmentStatus[slot.status]} />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            <time dateTime={slot.startAt}>{formatActivityDate(slot.startAt)}</time> até <time dateTime={slot.endAt}>{formatActivityDate(slot.endAt)}</time>
                          </p>
                          {slot.notes && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{slot.notes}</p>}
                          {canChange && (
                            <div className="flex flex-wrap gap-2">
                              {canReplace && <Button type="button" size="sm" disabled={busy} onClick={() => setEditor({ type: "assignment", assignment: slot, replace: true })}>Substituir voluntário</Button>}
                              <Button type="button" size="sm" variant="outline" disabled={busy || activeVolunteers.length === 0} onClick={() => setEditor({ type: "assignment", assignment: slot })}>Editar escala</Button>
                              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void cancelAssignment(slot)}>Cancelar escala</Button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}</PaginatedList>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
