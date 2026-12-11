"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useFormChanges } from "@/hooks/useFormChanges";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { useQueryState } from "@/hooks/useQueryState";
import { CalendarDays, Download, Plus, Upload } from "lucide-react";

import {
  ActivityFeedback, ActivityField, ActivityInput, ActivitySelect, formatActivityDate, isoFromLocal, localFromIso, type ActivityManager,
} from "@/components/activities/ActivityControls";
import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActivityResponse, EbdClassRecord, EbdLesson } from "@/lib/activities/types";

type WorkbenchProps = {
  manager: ActivityManager;
  record: EbdClassRecord;
  isAdmin: boolean;
  onUploading: (uploading: boolean) => void;
};
type SectionProps = Pick<WorkbenchProps, "manager" | "record">;

function EnrollmentPanel({ manager, record }: SectionProps) {
  const [selectedMember, setSelectedMember] = useState("");
  useUnsavedChanges(Boolean(selectedMember));
  const enrollments = manager.data.enrollments.filter((row) => row.classId === record.id);
  const active = enrollments.filter((row) => row.status === "active");
  const previous = enrollments.filter((row) => row.status === "cancelled");
  const enrolledIds = new Set(active.map((row) => row.memberId));
  const candidates = manager.data.people.filter((person) => !enrolledIds.has(person.id));

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedMember && await manager.run("class.enroll", { classId: record.id, memberId: selectedMember })) setSelectedMember("");
  }

  return (
    <section aria-label="Matrículas" className="space-y-4">
      {!record.archived && (
        <form data-dirty={selectedMember ? "true" : undefined} onSubmit={enroll} className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <ActivityField label="Selecionar membro">
              <ActivitySelect value={selectedMember} onChange={(change) => setSelectedMember(change.target.value)} disabled={manager.busy || candidates.length === 0} required>
                <option value="">Escolha um membro ativo</option>
                {candidates.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </ActivitySelect>
            </ActivityField>
            <Button disabled={manager.busy || !selectedMember || record.enrolled >= record.capacity}>Matricular</Button>
          </div>
          {record.enrolled >= record.capacity && <p className="text-sm text-muted-foreground">A turma atingiu a capacidade.</p>}
        </form>
      )}
      <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
      <div className="space-y-2">
        <h3 className="font-semibold">Alunos matriculados</h3>
        {!active.length && <p className="text-sm text-muted-foreground">Nenhuma matrícula ativa.</p>}
        <PaginatedList items={active} label="Alunos matriculados" resetKey={record.id}>{(pageItems) => (
          <ul className="space-y-2">
            {pageItems.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                <span className="text-sm font-medium">{row.memberName}</span>
                {!record.archived && <Button size="sm" type="button" variant="outline" disabled={manager.busy} aria-label={`Cancelar matrícula de ${row.memberName}`} onClick={() => {
                  if (window.confirm(`Cancelar a matrícula de ${row.memberName}?`)) void manager.run("class.unenroll", { classId: record.id, memberId: row.memberId });
                }}>Cancelar matrícula</Button>}
              </li>
            ))}
          </ul>
        )}</PaginatedList>
        {!!previous.length && (
          <details className="rounded-xl border p-3 text-sm">
            <summary className="cursor-pointer font-medium">Matrículas canceladas ({previous.length})</summary>
            <PaginatedList items={previous} label="Matrículas canceladas" resetKey={record.id}>{(pageItems) => (
              <ul className="mt-2 space-y-1 text-muted-foreground">{pageItems.map((row) => <li key={row.id}>{row.memberName}</li>)}</ul>
            )}</PaginatedList>
          </details>
        )}
      </div>
    </section>
  );
}

function LessonForm({ manager, record, lesson, onClose }: SectionProps & { lesson?: EbdLesson; onClose: () => void }) {
  const { attachForm, dirty, onChange: trackChange, confirmDiscard } = useFormChanges();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const startAt = isoFromLocal(String(fields.get("startAt")));
    const endAt = isoFromLocal(String(fields.get("endAt")));
    if (!startAt || !endAt || startAt >= endAt) {
      manager.showError("O término da aula deve ser posterior ao início.");
      return;
    }
    const result = await manager.run("lesson.save", {
      lesson: { id: lesson?.id, classId: record.id, title: String(fields.get("title")).trim(), startAt, endAt, checkinOpen: fields.has("checkinOpen") },
    });
    if (result) onClose();
  }

  return (
    <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onSubmit={save} className="space-y-3 rounded-xl border bg-muted/30 p-3">
      <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">
        <ActivityInput label="Título da aula" name="title" defaultValue={lesson?.title} required />
        <label className="flex items-center gap-2 self-end py-2 text-sm font-medium">
          <input name="checkinOpen" type="checkbox" className="size-4 accent-primary" defaultChecked={lesson?.checkinOpen} />
          Habilitar presença por código
        </label>
        <ActivityInput label="Início da aula" name="startAt" type="datetime-local" defaultValue={lesson ? localFromIso(lesson.startAt) : ""} required />
        <ActivityInput label="Término da aula" name="endAt" type="datetime-local" defaultValue={lesson ? localFromIso(lesson.endAt) : ""} required />
      </fieldset>
      <p className="text-xs text-muted-foreground">Horário de Brasília. O código funciona a partir de 15 minutos antes da aula até o término.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={manager.busy} onClick={() => { if (confirmDiscard()) onClose(); }}>Voltar</Button>
        <Button disabled={manager.busy}>Salvar aula</Button>
      </div>
      <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
    </form>
  );
}

function LessonAttendance({ manager, record, lesson }: SectionProps & { lesson: EbdLesson }) {
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState("");
  const attendance = manager.data.attendance.filter((row) => row.lessonId === lesson.id);
  const markByMember = new Map(attendance.map((row) => [row.memberId, row]));
  const current = manager.data.enrollments.filter((row) => row.classId === record.id && row.status === "active");
  const currentIds = new Set(current.map((row) => row.memberId));
  const roster = [...current, ...attendance.filter((row) => !currentIds.has(row.memberId))];
  const presentCount = attendance.filter((row) => row.present).length;
  const changes = Object.entries(draft).filter(([id, present]) => markByMember.get(id)?.present !== present);
  useUnsavedChanges(changes.length > 0);
  async function saveAttendance() {
    const result = await manager.run("lesson.attendance.bulk", { lessonId: lesson.id, marks: changes.map(([memberId, present]) => ({ memberId, present })) });
    if (result) { setDraft({}); setMessage("Chamada salva."); }
    else setMessage("Não foi possível salvar. Suas marcações foram preservadas; tente novamente.");
  }

  return (
    <section data-dirty={changes.length ? "true" : undefined} aria-label={`Chamada de ${lesson.title}`} className="space-y-2 rounded-xl border bg-muted/30 p-3">
      <div>
        <h4 className="font-semibold">Chamada</h4>
        <p className="text-sm text-muted-foreground">{presentCount} presenças · {attendance.length - presentCount} faltas registradas</p>
      </div>
      {!record.archived && !lesson.cancelled && <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { setDraft(Object.fromEntries(current.map(row => [row.memberId, true]))); setMessage(""); }}>Todos presentes</Button>
        <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { setDraft(Object.fromEntries(current.map(row => [row.memberId, false]))); setMessage(""); }}>Todos ausentes</Button>
        <Button size="sm" disabled={manager.busy || !changes.length} onClick={() => void saveAttendance()}>Salvar chamada</Button>
      </div>}
      <p role="status" className="text-sm text-muted-foreground">{changes.length ? `${changes.length} alterações não salvas` : message || "Nenhuma alteração pendente."}</p>
      <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
      {!roster.length && <p className="text-sm text-muted-foreground">Nenhum aluno para exibir.</p>}
      <PaginatedList items={roster} label="Chamada" resetKey={lesson.id}>{(pageItems) => (
        <ul className="divide-y">
          {pageItems.map((row) => {
            const mark = markByMember.get(row.memberId);
            const present = draft[row.memberId] ?? mark?.present;
            const editable = !record.archived && !lesson.cancelled && currentIds.has(row.memberId);
            return (
              <li key={row.memberId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="text-sm font-medium">{row.memberName}</p>
                  {mark && <p className="text-xs text-muted-foreground">{formatActivityDate(mark.recordedAt)}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge label={present === undefined ? "Sem registro" : present ? "Presente" : "Ausente"} tone={present ? "success" : "neutral"} />
                  {editable && (
                    <>
                      <Button size="sm" variant="outline" disabled={manager.busy || present === true} aria-label={`Registrar presença de ${row.memberName}`} onClick={() => setDraft(previous => ({ ...previous, [row.memberId]: true }))}>Presente</Button>
                      <Button size="sm" variant="outline" disabled={manager.busy || present === false} aria-label={`Registrar falta de ${row.memberName}`} onClick={() => setDraft(previous => ({ ...previous, [row.memberId]: false }))}>Ausente</Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}</PaginatedList>
    </section>
  );
}

function LessonPanel({ manager, record }: SectionProps) {
  const [period, setPeriod] = useQueryState("period", "upcoming");
  const [editor, updateEditor] = useState<string | null>(null);
  const [attendance, updateAttendance] = useQueryState("lesson");
  function discardAllowed() { return !document.querySelector('[data-ebd-workbench] [data-dirty="true"]') || window.confirm("Há alterações não salvas. Deseja descartá-las?"); }
  function setEditor(id: string | null) { if (id === null || discardAllowed()) updateEditor(id); }
  function setAttendance(id: string | null) { if (discardAllowed()) updateAttendance(id ?? ""); }
  const allLessons = manager.data.lessons.filter((lesson) => lesson.classId === record.id);
  const today = localFromIso(new Date().toISOString()).slice(0, 10);
  const lessons = allLessons.filter(lesson => lesson.id === attendance || (period === "cancelled" ? lesson.cancelled : !lesson.cancelled && (period === "history" ? localFromIso(lesson.endAt).slice(0, 10) < today : localFromIso(lesson.endAt).slice(0, 10) >= today))).sort((a, b) => period === "history" ? b.startAt.localeCompare(a.startAt) : a.startAt.localeCompare(b.startAt));
  const editedLesson = allLessons.find((lesson) => lesson.id === editor);

  return (
    <section aria-label="Aulas e chamada" className="space-y-3" onClickCapture={event => {
      if ((event.target as Element).closest('nav[aria-label^="Aulas:"] button') && !discardAllowed()) { event.preventDefault(); event.stopPropagation(); }
    }} onChangeCapture={event => {
      if ((event.target as Element).getAttribute("aria-label") === "Registros por página de Aulas" && !discardAllowed()) { event.preventDefault(); event.stopPropagation(); }
    }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Aulas e chamada</h3>
        {!record.archived && editor !== "new" && <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { manager.clearFeedback(); setEditor("new"); }}><Plus /> Nova aula</Button>}
      </div>
      <ActivityField label="Exibir aulas"><ActivitySelect value={period} onChange={event => { if (discardAllowed()) { setPeriod(event.target.value); updateAttendance(""); } }}><option value="upcoming">Hoje e próximas</option><option value="history">Histórico</option><option value="cancelled">Canceladas</option></ActivitySelect></ActivityField>
      {editor === "new" && <LessonForm key="new" manager={manager} record={record} onClose={() => setEditor(null)} />}
      {!record.archived && editedLesson && !editedLesson.cancelled && (
        <LessonForm key={editedLesson.id} manager={manager} record={record} lesson={editedLesson} onClose={() => setEditor(null)} />
      )}
      {!lessons.length && editor !== "new" && <p className="text-sm text-muted-foreground">Nenhuma aula agendada.</p>}
      <PaginatedList items={lessons} label="Aulas" resetKey={`${record.id}-${period}`}>{(pageItems) => (
        <div className="space-y-3">
          {pageItems.map((lesson) => (
            <article key={lesson.id} className="space-y-2 rounded-xl border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="font-medium">{lesson.title}</h4>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground"><CalendarDays className="size-4 shrink-0" aria-hidden="true" /> {formatActivityDate(lesson.startAt)} · {formatActivityDate(lesson.endAt)}</p>
                </div>
                <StatusBadge label={lesson.cancelled ? "Cancelada" : lesson.checkinOpen ? "Código habilitado" : "Código fechado"} tone={lesson.checkinOpen && !lesson.cancelled ? "info" : "neutral"} />
              </div>
              {!record.archived && !lesson.cancelled && lesson.checkinCode && (
                <p className="text-sm text-muted-foreground">Código de presença <code className="ml-1 rounded bg-muted px-2 py-1 font-semibold text-foreground">{lesson.checkinCode}</code></p>
              )}
              <div className="flex flex-wrap gap-2">
                {!record.archived && !lesson.cancelled && editor !== lesson.id && (
                  <>
                    <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { manager.clearFeedback(); setEditor(lesson.id); }}>Editar aula</Button>
                    <Button size="sm" variant="ghost" className="text-destructive" disabled={manager.busy} onClick={() => {
                      if (discardAllowed() && window.confirm(`Cancelar a aula ${lesson.title}?`)) void manager.run("lesson.cancel", { id: lesson.id });
                    }}>Cancelar aula</Button>
                  </>
                )}
                <Button size="sm" variant="outline" aria-expanded={attendance === lesson.id} onClick={() => setAttendance(attendance === lesson.id ? null : lesson.id)}>
                  {attendance === lesson.id ? "Fechar chamada" : "Abrir chamada"}
                </Button>
              </div>
              {attendance === lesson.id && <LessonAttendance manager={manager} record={record} lesson={lesson} />}
            </article>
          ))}
        </div>
      )}</PaginatedList>
    </section>
  );
}

function MaterialPanel({ manager, record, onUploading }: SectionProps & Pick<WorkbenchProps, "onUploading">) {
  const { attachForm, dirty, onChange: trackChange, reset } = useFormChanges();
  const fileId = useId();
  const uploading = useRef(false);
  const materials = manager.data.materials.filter((material) => material.classId === record.id);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading.current || manager.busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024) {
      manager.showError("Selecione um arquivo de até 10 MiB.");
      return;
    }
    data.set("classId", record.id);
    uploading.current = true;
    onUploading(true);
    manager.clearFeedback();
    try {
      const response = await fetch("/api/activities/materials", { method: "POST", body: data });
      const result = await response.json() as Partial<ActivityResponse> & { error?: string };
      if (!response.ok) throw new Error(result.error || "Não foi possível enviar o material.");
      form.reset();
      reset();
      if (!await manager.refresh()) manager.showError("Material enviado. Não foi possível atualizar a lista.");
    } catch (error) {
      manager.showError(error instanceof TypeError || error instanceof SyntaxError ? "Não foi possível comunicar com o servidor." : error instanceof Error ? error.message : "Não foi possível enviar o material.");
    } finally {
      uploading.current = false;
      onUploading(false);
    }
  }

  return (
    <section aria-label="Materiais" className="space-y-3">
      <h3 className="font-semibold">Materiais da turma</h3>
      {!record.archived && (
        <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onSubmit={upload} className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-1.5">
              <label htmlFor={fileId} className="text-sm font-medium">Arquivo para a turma</label>
              <Input id={fileId} name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain" disabled={manager.busy} required />
            </div>
            <Button disabled={manager.busy}><Upload /> Enviar material</Button>
          </div>
          <p className="text-xs text-muted-foreground">PDF, PNG, JPEG ou TXT de até 10 MiB.</p>
          <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
        </form>
      )}
      {!materials.length && <p className="text-sm text-muted-foreground">Nenhum material disponível nesta turma.</p>}
      <PaginatedList items={materials} label="Materiais" resetKey={record.id}>{(pageItems) => (
        <ul className="space-y-2">
          {pageItems.map((material) => (
            <li key={material.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
              <div className="min-w-0">
                <p className="break-all text-sm font-medium">{material.name}</p>
                <p className="text-xs text-muted-foreground">{Math.max(1, Math.round(material.bytes / 1024))} KiB · {formatActivityDate(material.createdAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm"><a href={`/api/activities/materials/${encodeURIComponent(material.id)}`} aria-label={`Baixar ${material.name}`}><Download /> Baixar</a></Button>
                {!record.archived && <Button type="button" variant="ghost" size="sm" className="text-destructive" disabled={manager.busy} aria-label={`Excluir ${material.name}`} onClick={() => {
                  if (window.confirm(`Excluir o arquivo ${material.name}?`)) void manager.run("material.delete", { id: material.id });
                }}>Excluir</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}</PaginatedList>
    </section>
  );
}

export default function EbdClassWorkbench({ manager, record, onUploading }: WorkbenchProps) {
  const [tab, setTab] = useState("lessons");
  return (
    <Tabs data-ebd-workbench value={tab} onValueChange={next => { if (!document.querySelector('[data-ebd-workbench] [data-dirty="true"]') || window.confirm("Há alterações não salvas. Deseja descartá-las?")) setTab(next); }} className="space-y-3 border-t pt-4">
      <TabsList className="h-auto max-w-full flex-wrap justify-start">
        <TabsTrigger value="lessons">Aulas e chamada</TabsTrigger>
        <TabsTrigger value="enrollments">Matrículas</TabsTrigger>
        <TabsTrigger value="materials">Materiais</TabsTrigger>
      </TabsList>
      <TabsContent value="lessons"><LessonPanel manager={manager} record={record} /></TabsContent>
      <TabsContent value="enrollments"><EnrollmentPanel manager={manager} record={record} /></TabsContent>
      <TabsContent value="materials"><MaterialPanel manager={manager} record={record} onUploading={onUploading} /></TabsContent>
    </Tabs>
  );
}
