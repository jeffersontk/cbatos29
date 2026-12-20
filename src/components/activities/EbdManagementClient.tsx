"use client";
import {useEbdUpdates} from '@/hooks/useEbdUpdates';

import Link from "next/link";
import EbdNextLesson from "@/components/member/EbdNextLesson";
import { useRef, useState, type FormEvent } from "react";
import { useFormChanges } from "@/hooks/useFormChanges";
import { useQueryState } from "@/hooks/useQueryState";
import { DoorOpen, Plus, Users } from "lucide-react";

import {
  ActivityFeedback, ActivityField, ActivityInput, ActivitySelect, useActivityData, type ActivityManager,
} from "@/components/activities/ActivityControls";
import EbdClassWorkbench from "@/components/activities/EbdClassWorkbench";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ActivitySnapshot, EbdClassRecord } from "@/lib/activities/types";
import type { AppSession } from "@/lib/auth/session";

function ClassForm({ manager, record, isAdmin, onClose }: { manager: ActivityManager; record?: EbdClassRecord; isAdmin: boolean; onClose: () => void }) {
  const { attachForm, dirty, onChange: trackChange, confirmDiscard } = useFormChanges();
  const [teacherSearch,setTeacherSearch]=useState("");
  const [teacherIds,setTeacherIds]=useState(record?.teacherIds??(record?[record.teacherId]:[]));
  const teachers = manager.data.people.filter((person) => person.roles.includes("ebd_teacher") || person.roles.includes("admin"));

  async function save(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const fields = new FormData(submission.currentTarget);
    const result = await manager.run("class.save", {
      class: {
        id: record?.id,
        name: String(fields.get("name")).trim(),
        description: String(fields.get("description")).trim(),
        room: String(fields.get("room")).trim(),
        teacherId: isAdmin ? fields.get("teacherId") : undefined,
        ...(isAdmin?{teacherIds:[...new Set([String(fields.get("teacherId")),...teacherIds])]}:{}),
        capacity: Number(fields.get("capacity")),
        visibility: fields.get("visibility"),
      },
    });
    if (result) onClose();
  }

  return (
    <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onSubmit={save} className="space-y-4">
      <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">
        <ActivityInput label="Nome da turma" name="name" defaultValue={record?.name} required />
        <ActivityInput label="Sala" name="room" defaultValue={record?.room} />
        <ActivityInput label="Capacidade" name="capacity" type="number" min={1} max={100_000} defaultValue={record?.capacity ?? 20} required />
        <ActivityField label="Visibilidade da turma">
          <ActivitySelect name="visibility" defaultValue={record?.visibility ?? "members"}>
            <option value="members">Membros</option>
            <option value="public">Pública</option>
          </ActivitySelect>
        </ActivityField>
        {isAdmin && (
          <ActivityField label="Professor responsável">
            <ActivitySelect name="teacherId" defaultValue={record?.teacherId ?? ""} required>
              <option value="">Selecione uma pessoa</option>
              {record?.teacherId && !teachers.some((teacher) => teacher.id === record.teacherId) && <option value={record.teacherId}>{record.teacherName}</option>}
              {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
            </ActivitySelect>
          </ActivityField>
        )}
        {isAdmin&&<fieldset className="min-w-0 space-y-2 rounded-xl border p-3 sm:col-span-2"><legend className="px-1 text-sm font-medium">Equipe de professores</legend><ActivityInput label="Buscar professor" type="search" value={teacherSearch} onChange={event=>setTeacherSearch(event.target.value)} placeholder="Nome do professor…"/><p className="text-xs text-muted-foreground">O responsável também faz parte da equipe. Os professores vinculados podem administrar esta turma.</p><div className="max-h-52 space-y-1 overflow-y-auto">{teachers.filter(person=>person.name.toLocaleLowerCase('pt-BR').includes(teacherSearch.toLocaleLowerCase('pt-BR'))).map(person=><label key={person.id} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm"><input type="checkbox" checked={teacherIds.includes(person.id)} onChange={event=>setTeacherIds(current=>event.target.checked?[...current,person.id]:current.filter(id=>id!==person.id))}/>{person.name}</label>)}</div></fieldset>}
        <ActivityField label="Descrição" className="sm:col-span-2">
          <Textarea name="description" defaultValue={record?.description} rows={3} />
        </ActivityField>
      </fieldset>
      {isAdmin && teachers.length === 0 && !record?.teacherId && (
        <p className="text-sm text-muted-foreground">A turma precisa de um professor da EBD ou administrador ativo.</p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => { if (confirmDiscard()) onClose(); }} disabled={manager.busy}>Voltar</Button>
        <Button disabled={manager.busy}>Salvar turma</Button>
      </div>
    </form>
  );
}

function ClassEditor({
  manager, record, isAdmin, onClose, onUploading,
}: { manager: ActivityManager; record?: EbdClassRecord; isAdmin: boolean; onClose: () => void; onUploading: (uploading: boolean) => void }) {
  const [editing, setEditing] = useState(false);

  async function toggleArchive() {
    if (!record) return;
    if (!record.archived && !window.confirm(`Arquivar a turma ${record.name}?`)) return;
    await manager.run("class.archive", { id: record.id, archived: !record.archived });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{record?.name ?? "Nova turma"}</DialogTitle>
        <DialogDescription>{record ? `${record.teacherName}${record.room ? ` · ${record.room}` : ""}` : "Defina a pessoa responsável, a sala e o número de vagas."}</DialogDescription>
      </DialogHeader>
      <div className="sticky top-0 z-10"><ActivityFeedback busy={manager.busy} feedback={manager.feedback} /></div>
      {!record || editing ? <ClassForm manager={manager} record={record} isAdmin={isAdmin} onClose={record ? () => setEditing(false) : onClose} /> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {record.archived && <StatusBadge label="Arquivada" />}
            <StatusBadge label={record.visibility === "public" ? "Pública" : "Membros"} tone="info" />
            <StatusBadge label={`${record.enrolled} de ${record.capacity} vagas ocupadas`} tone={record.enrolled < record.capacity ? "success" : "warning"} />
          </div>
          {record.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{record.description}</p>}
          <div className="flex flex-wrap gap-2">
            {(!record.archived || isAdmin) && <Button variant="outline" disabled={manager.busy} onClick={() => { manager.clearFeedback(); setEditing(true); }}>Editar turma</Button>}
            {isAdmin && <Button variant="outline" disabled={manager.busy} onClick={toggleArchive}>{record.archived ? "Restaurar turma" : "Arquivar turma"}</Button>}
          </div>
          <EbdClassWorkbench manager={manager} record={record} isAdmin={isAdmin} onUploading={onUploading} />
        </>
      )}
    </>
  );
}

export function EbdClassWorkspace({manager,record,isAdmin,onUploading}:{manager:ActivityManager;record:EbdClassRecord;isAdmin:boolean;onUploading:(uploading:boolean)=>void}) {
  const [editing,setEditing]=useState(false);
  return <div data-ebd-editor className="min-w-0 space-y-5">
    <Link href="/portal/ebd" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Todas as minhas turmas</Link>
    <header className="space-y-2"><h1 className="break-words text-2xl font-semibold sm:text-3xl">{record.name}</h1><p className="break-words text-sm text-muted-foreground">{record.teacherNames?.join(', ')||record.teacherName}{record.room?' · '+record.room:''}</p><p className="text-sm text-muted-foreground">{record.enrolled} alunos · {record.capacity} vagas{record.archived?' · Arquivada':''}</p></header>
    <ActivityFeedback busy={manager.busy} feedback={manager.feedback}/>
    {editing?<ClassForm manager={manager} record={record} isAdmin={isAdmin} onClose={()=>setEditing(false)}/>:<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={manager.busy||record.archived&&!isAdmin} onClick={()=>setEditing(true)}>Configurações da turma</Button>{isAdmin&&<Button variant="ghost" disabled={manager.busy} onClick={()=>{if(window.confirm(`${record.archived?'Restaurar':'Arquivar'} a turma ${record.name}?`))void manager.run('class.archive',{id:record.id,archived:!record.archived});}}>{record.archived?'Restaurar turma':'Arquivar turma'}</Button>}</div>}
    {!editing&&<EbdClassWorkbench manager={manager} record={record} isAdmin={isAdmin} onUploading={onUploading}/>}
  </div>;
}

export default function EbdManagementClient({ initialData, session }: { initialData: ActivitySnapshot; session: AppSession }) {
  const dataManager = useActivityData(initialData);
  useEbdUpdates(dataManager.refresh);
  const [uploading, setUploading] = useState(false);
  const [selectedId, setSelectedId] = useQueryState("class");
  const [filter, setFilter] = useQueryState("classes", "active");
  const trigger = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLSelectElement>(null);
  const manager = { ...dataManager, busy: dataManager.busy || uploading };
  const isAdmin = session.roles.includes("admin");
  const classes = manager.data.classes.filter((record) => isAdmin || (session.roles.includes("ebd_teacher") && (record.teacherIds??[record.teacherId]).includes(session.memberId??'')));
  const active = classes.filter((record) => !record.archived);
  const visible = classes.filter((record) => filter === "all" || record.archived === (filter === "archived"));
  const lessonIds = new Set(manager.data.lessons.filter((lesson) => !lesson.cancelled && active.some((record) => record.id === lesson.classId)).map((lesson) => lesson.id));
  const attendance = manager.data.attendance.filter((row) => lessonIds.has(row.lessonId));
  const frequency = attendance.length ? `${Math.round(100 * attendance.filter((row) => row.present).length / attendance.length)}%` : "—";
  const showEditor = selectedId === "new";

  function openEditor(id: string, target: HTMLButtonElement) {
    trigger.current = target;
    manager.clearFeedback();
    setSelectedId(id);
  }

  return (
    <DashboardLayout title="Escola Bíblica Dominical" subtitle="Organize turmas, prepare aulas e acompanhe a frequência dos alunos."
      actions={[{ label: "Abrir calendário", href: "/portal/agenda/gestao", variant: "outline" }]}
    >
      <EbdNextLesson data={manager.data} classIds={new Set(active.map(row=>row.id))} now={manager.data.generatedAt??0}/>
      {isAdmin&&<p className="text-sm text-muted-foreground">{active.length} turmas ativas · {active.reduce((sum,record)=>sum+record.enrolled,0)} matrículas · {frequency} de presenças entre chamadas registradas</p>}
      {!showEditor && <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Turmas</CardTitle>
            <CardDescription className="mt-1">{visible.length} {visible.length === 1 ? "turma" : "turmas"}</CardDescription>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <ActivityField label="Exibir turmas">
              <ActivitySelect ref={filterRef} value={filter} onChange={(change) => setFilter(change.target.value)}>
                <option value="active">Ativas</option>
                <option value="archived">Arquivadas</option>
                <option value="all">Todas</option>
              </ActivitySelect>
            </ActivityField>
            {isAdmin && <Button disabled={manager.busy} onClick={(click) => openEditor("new", click.currentTarget)}><Plus /> Nova turma</Button>}
          </div>
        </CardHeader>
        <CardContent><PaginatedList items={visible} label="Turmas de EBD" resetKey={filter}>{pageItems => <div className="grid gap-3 sm:grid-cols-2">
          {!visible.length && <p className="text-sm text-muted-foreground sm:col-span-2">{classes.length ? "Nenhuma turma neste filtro." : isAdmin ? "Crie uma turma e designe um professor para começar." : "Nenhuma turma está sob sua responsabilidade."}</p>}
          {pageItems.map((record) => (
            <article key={record.id} className="flex flex-col gap-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="break-words font-semibold">{record.name}</h2>
                <StatusBadge label={record.archived ? "Arquivada" : `${record.capacity - record.enrolled} vagas livres`} tone={record.archived ? "neutral" : record.enrolled < record.capacity ? "success" : "warning"} />
              </div>
              <div className="space-y-1 text-sm text-muted-foreground">
                <p className="flex items-center gap-2"><Users className="size-4 shrink-0" aria-hidden="true" /> {record.teacherNames?.join(', ')||record.teacherName}</p>
                {record.room && <p className="flex items-center gap-2"><DoorOpen className="size-4 shrink-0" aria-hidden="true" /> {record.room}</p>}
                <p>{record.enrolled} de {record.capacity} vagas ocupadas</p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-auto self-start"><Link href={`/portal/ebd/${record.id}`} aria-label={`Gerenciar ${record.name}`}>Abrir turma</Link></Button>
            </article>
          ))}
        </div>}</PaginatedList></CardContent>
      </Card>
      <Dialog open={showEditor} onOpenChange={(open) => { if (!open && !manager.busy && (!document.querySelector('[data-ebd-editor] [data-dirty="true"]') || window.confirm("Há alterações não salvas. Deseja descartá-las?"))) setSelectedId(""); }}>
        {showEditor && (
          <DialogContent data-ebd-editor className="max-h-[90dvh] w-[calc(100%_-_1rem)] overflow-auto sm:max-w-3xl" onCloseAutoFocus={(event) => {
            event.preventDefault();
            (trigger.current?.isConnected ? trigger.current : filterRef.current)?.focus();
          }}>
            <ClassEditor key={selectedId} manager={manager} record={undefined} isAdmin={isAdmin} onClose={() => setSelectedId("")} onUploading={setUploading} />
          </DialogContent>
        )}
      </Dialog>
    </DashboardLayout>
  );
}
