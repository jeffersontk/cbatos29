"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CalendarDays, Download, Plus, Upload } from "lucide-react";

import {
  ActivityField, ActivityInput, ActivitySelect, formatActivityDate, isoFromLocal, localFromIso, type ActivityManager,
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

function EnrollmentPanel({ manager, record, isAdmin }: SectionProps & { isAdmin: boolean }) {
  const [selectedMember, setSelectedMember] = useState("");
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
      {!record.archived && isAdmin && (
        <form onSubmit={enroll} className="space-y-2 rounded-xl border bg-muted/30 p-3">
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
      {!record.archived && !isAdmin && (
        <p className="text-sm text-muted-foreground">Novos alunos podem se matricular pelo portal. A administração também pode incluir alunos.</p>
      )}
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
    <form onSubmit={save} className="space-y-3 rounded-xl border bg-muted/30 p-3">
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
        <Button type="button" variant="outline" disabled={manager.busy} onClick={onClose}>Voltar</Button>
        <Button disabled={manager.busy}>Salvar aula</Button>
      </div>
    </form>
  );
}

function LessonAttendance({ manager, record, lesson }: SectionProps & { lesson: EbdLesson }) {
  const attendance = manager.data.attendance.filter((row) => row.lessonId === lesson.id);
  const markByMember = new Map(attendance.map((row) => [row.memberId, row]));
  const current = manager.data.enrollments.filter((row) => row.classId === record.id && row.status === "active");
  const currentIds = new Set(current.map((row) => row.memberId));
  const roster = [...current, ...attendance.filter((row) => !currentIds.has(row.memberId))];
  const presentCount = attendance.filter((row) => row.present).length;

  return (
    <section aria-label={`Chamada de ${lesson.title}`} className="space-y-2 rounded-xl border bg-muted/30 p-3">
      <div>
        <h4 className="font-semibold">Chamada</h4>
        <p className="text-sm text-muted-foreground">{presentCount} presenças · {attendance.length - presentCount} faltas registradas</p>
      </div>
      {!roster.length && <p className="text-sm text-muted-foreground">Nenhum aluno para exibir.</p>}
      <PaginatedList items={roster} label="Chamada" resetKey={lesson.id}>{(pageItems) => (
        <ul className="divide-y">
          {pageItems.map((row) => {
            const mark = markByMember.get(row.memberId);
            const editable = !record.archived && !lesson.cancelled && currentIds.has(row.memberId);
            return (
              <li key={row.memberId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="text-sm font-medium">{row.memberName}</p>
                  {mark && <p className="text-xs text-muted-foreground">{formatActivityDate(mark.recordedAt)}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge label={mark ? mark.present ? "Presente" : "Ausente" : "Sem registro"} tone={mark?.present ? "success" : "neutral"} />
                  {editable && (
                    <>
                      <Button size="sm" variant="outline" disabled={manager.busy || mark?.present === true} aria-label={`Registrar presença de ${row.memberName}`} onClick={() => manager.run("attendance.save", { lessonId: lesson.id, memberId: row.memberId, present: true })}>Presente</Button>
                      <Button size="sm" variant="outline" disabled={manager.busy || mark?.present === false} aria-label={`Registrar falta de ${row.memberName}`} onClick={() => manager.run("attendance.save", { lessonId: lesson.id, memberId: row.memberId, present: false })}>Ausente</Button>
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
  const [editor, setEditor] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<string | null>(null);
  const lessons = manager.data.lessons.filter((lesson) => lesson.classId === record.id).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const editedLesson = lessons.find((lesson) => lesson.id === editor);

  return (
    <section aria-label="Aulas e chamada" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Aulas e chamada</h3>
        {!record.archived && editor !== "new" && <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { manager.clearFeedback(); setEditor("new"); }}><Plus /> Nova aula</Button>}
      </div>
      {editor === "new" && <LessonForm key="new" manager={manager} record={record} onClose={() => setEditor(null)} />}
      {!record.archived && editedLesson && !editedLesson.cancelled && (
        <LessonForm key={editedLesson.id} manager={manager} record={record} lesson={editedLesson} onClose={() => setEditor(null)} />
      )}
      {!lessons.length && editor !== "new" && <p className="text-sm text-muted-foreground">Nenhuma aula agendada.</p>}
      <PaginatedList items={lessons} label="Aulas" resetKey={record.id}>{(pageItems) => (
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
                      if (window.confirm(`Cancelar a aula ${lesson.title}?`)) void manager.run("lesson.cancel", { id: lesson.id });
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
        <form onSubmit={upload} className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-1.5">
              <label htmlFor={fileId} className="text-sm font-medium">Arquivo para a turma</label>
              <Input id={fileId} name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain" disabled={manager.busy} required />
            </div>
            <Button disabled={manager.busy}><Upload /> Enviar material</Button>
          </div>
          <p className="text-xs text-muted-foreground">PDF, PNG, JPEG ou TXT de até 10 MiB.</p>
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

export default function EbdClassWorkbench({ manager, record, isAdmin, onUploading }: WorkbenchProps) {
  return (
    <Tabs defaultValue="lessons" className="space-y-3 border-t pt-4">
      <TabsList className="h-auto max-w-full flex-wrap justify-start">
        <TabsTrigger value="lessons">Aulas e chamada</TabsTrigger>
        <TabsTrigger value="enrollments">Matrículas</TabsTrigger>
        <TabsTrigger value="materials">Materiais</TabsTrigger>
      </TabsList>
      <TabsContent value="lessons"><LessonPanel manager={manager} record={record} /></TabsContent>
      <TabsContent value="enrollments"><EnrollmentPanel manager={manager} record={record} isAdmin={isAdmin} /></TabsContent>
      <TabsContent value="materials"><MaterialPanel manager={manager} record={record} onUploading={onUploading} /></TabsContent>
    </Tabs>
  );
}
