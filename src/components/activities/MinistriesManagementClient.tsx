"use client";

import { useState, type FormEvent } from "react";
import { CalendarClock, HandHeart, UsersRound } from "lucide-react";

import KpiCard from "@/components/dashboard/KpiCard";
import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActivitySnapshot, MinistryInterestRecord, MinistryRecord, MinistryVolunteer, ServingAssignmentRecord } from "@/lib/activities/types";
import type { AppSession } from "@/lib/auth/session";

import { ActivityFeedback, ActivityField, ActivitySelect, formatActivityDate, useActivityData } from "./ActivityControls";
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
  initialData, session,
}: {
  initialData: ActivitySnapshot;
  session: AppSession;
}) {
  const { data, busy, feedback, run, refresh, clearFeedback } = useActivityData(initialData);
  const [observedAt, setObservedAt] = useState(() => Date.now());
  const [selectedId, setSelectedId] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [interestDrafts, setInterestDrafts] = useState<Record<string, MinistryInterestRecord["status"]>>({});
  const isAdmin = session.roles.includes("admin");
  const ministries = data.ministries.filter((ministry) => isAdmin || ministry.leaderId === session.memberId);
  const selected = ministries.find((ministry) => ministry.id === selectedId)
    ?? ministries.find((ministry) => !ministry.archived) ?? ministries[0];
  const canEdit = Boolean(selected && !selected.archived);
  const leaders = data.people.filter((person) => person.roles.some((role) => role === "admin" || role === "ministry_leader" || role === "ministry_subleader"));
  const interests = data.interests.filter((interest) => interest.ministryId === selected?.id);
  const volunteers = data.volunteers.filter((volunteer) => volunteer.ministryId === selected?.id);
  const activeVolunteers = volunteers.filter((volunteer) => volunteer.active);
  const candidates = data.people.filter((person) =>
    !volunteers.some((volunteer) => volunteer.memberId === person.id) &&
    (isAdmin || interests.some((interest) => interest.memberId === person.id)),
  );
  const assignments = data.assignments.filter((assignment) => assignment.ministryId === selected?.id)
    .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  const managedIds = new Set(ministries.map((ministry) => ministry.id));
  const awaitingReview = data.interests.filter((interest) => managedIds.has(interest.ministryId) && (interest.status === "new" || interest.status === "conversation")).length;
  const substitutions = data.assignments.filter((slot) => managedIds.has(slot.ministryId) && slot.status === "replacement" && Date.parse(slot.endAt) > observedAt).length;

  async function refreshMinistries() {
    if (await refresh()) setObservedAt(Date.now());
  }

  function closeEditor() {
    setEditor(undefined);
  }

  function selectMinistry(id: string) {
    setSelectedId(id);
    closeEditor();
    clearFeedback();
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

  async function saveAssignment(assignment: Partial<ServingAssignmentRecord>) {
    if (await run("assignment.save", { assignment })) closeEditor();
  }

  async function cancelAssignment(assignment: ServingAssignmentRecord) {
    if (!window.confirm(`Cancelar a escala de ${assignment.memberName}?`)) return;
    if (await run("assignment.cancel", { id: assignment.id })) closeEditor();
  }

  return (
    <div className="space-y-6">
      <section aria-label="Resumo de ministérios" className="kpi-grid">
        <KpiCard title="Ministérios ativos" value={String(ministries.filter((ministry) => !ministry.archived).length)} helper="Frentes em funcionamento" icon={UsersRound} />
        <KpiCard title="Interesses em andamento" value={String(awaitingReview)} helper="Novos ou em conversa" icon={HandHeart} />
        <KpiCard title="Substituições solicitadas" value={String(substitutions)} helper="Escalas a remanejar" icon={CalendarClock} />
      </section>

      <Card className="border-border/70">
        <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
          <div className="space-y-2">
            <CardTitle className="text-xl">Ministérios</CardTitle>
            <CardDescription>Escolha uma frente para acompanhar voluntários e escalas.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void refreshMinistries()}>Atualizar</Button>
            {isAdmin && <Button type="button" size="sm" disabled={busy} onClick={() => setEditor({ type: "ministry" })}>Novo ministério</Button>}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ActivityFeedback busy={busy} feedback={feedback} />
          {selected ? (
            <>
              <ActivityField label="Ministério">
                <ActivitySelect value={selected.id} onChange={(event) => selectMinistry(event.target.value)} disabled={busy}>
                  {ministries.map((ministry) => <option key={ministry.id} value={ministry.id}>{ministry.name}{ministry.archived ? " (arquivado)" : ""}</option>)}
                </ActivitySelect>
              </ActivityField>
              <div className="space-y-3 rounded-2xl border border-border/70 bg-background p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold">{selected.name}</h4>
                    <p className="text-sm text-muted-foreground">Responsável · {selected.leaderName}</p>
                  </div>
                  {selected.archived && <StatusBadge label="Arquivado" />}
                </div>
                {selected.description && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{selected.description}</p>}
                {selected.openRoles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selected.openRoles.map((role) => <StatusBadge key={role} label={role} tone="info" />)}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {(canEdit || isAdmin) && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditor({ type: "ministry", ministry: selected })}>Editar ministério</Button>}
                  {isAdmin && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void archiveMinistry(selected)}>{selected.archived ? "Reativar ministério" : "Arquivar ministério"}</Button>}
                </div>
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              {isAdmin ? "Nenhum ministério cadastrado. Crie o primeiro e escolha um responsável." : "Nenhum ministério sob sua responsabilidade."}
            </p>
          )}
          {editor?.type === "ministry" && (
            <MinistryDetailsForm key={editor.ministry?.id ?? "new"} ministry={editor.ministry} leaders={leaders} isAdmin={isAdmin} busy={busy} save={saveMinistry} cancel={closeEditor} />
          )}
        </CardContent>
      </Card>

      {selected && (
        <>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-xl">Interesses</CardTitle>
                <CardDescription>Marque como integrado para adicionar a pessoa à equipe de voluntários.</CardDescription>
              </CardHeader>
              <CardContent>
                {interests.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum interesse registrado.</p> : (
                  <PaginatedList items={interests} label="Interesses" resetKey={selected.id}>{(pageItems) => (
                    <ul className="space-y-3">
                      {pageItems.map((interest) => (
                        <InterestRow key={`${interest.id}-${interest.status}`} interest={interest} status={interestDrafts[`${interest.id}-${interest.status}`] ?? interest.status} setStatus={(status) => setInterestDrafts((drafts) => ({ ...drafts, [`${interest.id}-${interest.status}`]: status }))} canEdit={canEdit} busy={busy} review={(id, status) => run("interest.review", { id, status })} />
                      ))}
                    </ul>
                  )}</PaginatedList>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
                <div className="space-y-2">
                  <CardTitle className="text-xl">Voluntários</CardTitle>
                  <CardDescription>{activeVolunteers.length} {activeVolunteers.length === 1 ? "vínculo ativo" : "vínculos ativos"}</CardDescription>
                </div>
                {canEdit && candidates.length > 0 && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditor({ type: "volunteer" })}>Integrar voluntário</Button>}
              </CardHeader>
              <CardContent className="space-y-4">
                {editor?.type === "volunteer" && (
                  <MinistryVolunteerForm key={editor.volunteer?.id ?? "new"} ministry={selected} volunteer={editor.volunteer} candidates={candidates} busy={busy} save={saveVolunteer} cancel={closeEditor} />
                )}
                {volunteers.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum voluntário integrado.</p> : (
                  <PaginatedList items={volunteers} label="Voluntários" resetKey={selected.id}>{(pageItems) => (
                    <ul className="space-y-3">
                      {pageItems.map((volunteer) => (
                        <li key={volunteer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background p-4">
                          <div className="min-w-0">
                            <p className="break-words font-semibold">{volunteer.memberName}</p>
                            <p className="text-sm text-muted-foreground">{volunteer.role}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge label={volunteer.active ? "Ativo" : "Inativo"} tone={volunteer.active ? "success" : "neutral"} />
                            {canEdit && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setEditor({ type: "volunteer", volunteer })} aria-label={`Editar vínculo de ${volunteer.memberName}`}>Editar vínculo</Button>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}</PaginatedList>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
              <div className="space-y-2">
                <CardTitle className="text-xl">Escalas</CardTitle>
                <CardDescription>Confira confirmações e pedidos de substituição. Horários de São Paulo.</CardDescription>
              </div>
              {canEdit && <Button type="button" size="sm" disabled={busy || activeVolunteers.length === 0} onClick={() => setEditor({ type: "assignment" })}>Nova escala</Button>}
            </CardHeader>
            <CardContent className="space-y-4">
              {canEdit && activeVolunteers.length === 0 && <p className="text-sm text-muted-foreground">Integre um voluntário ativo para montar a primeira escala.</p>}
              {editor?.type === "assignment" && (
                <MinistryAssignmentForm key={`${editor.assignment?.id ?? "new"}-${Boolean(editor.replace)}`} ministry={selected} assignment={editor.assignment} activeVolunteers={activeVolunteers} replace={Boolean(editor.replace)} busy={busy} save={saveAssignment} cancel={closeEditor} />
              )}
              {assignments.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma escala registrada.</p> : (
                <PaginatedList items={assignments} label="Escalas" resetKey={selected.id}>{(pageItems) => (
                  <ul className="grid gap-3 xl:grid-cols-2">
                    {pageItems.map((slot) => {
                      const canChange = canEdit && slot.status !== "cancelled" && Date.parse(slot.endAt) > observedAt;
                      const canReplace = slot.status === "replacement" && activeVolunteers.some((person) => person.memberId !== slot.memberId);
                      return (
                        <li key={slot.id} className="space-y-2 rounded-2xl border border-border/70 bg-background p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold">{slot.memberName}</p>
                              <p className="text-sm text-muted-foreground">{slot.role}</p>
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
