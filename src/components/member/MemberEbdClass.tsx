"use client";
import type { FormEvent } from "react";
import Link from "next/link";
import PaginatedList from "@/components/common/PaginatedList";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { ActivityInput, formatActivityDate, type ActivityManager } from "@/components/activities/ActivityControls";
import type { EbdClassRecord } from "@/lib/activities/types";

export default function MemberClass({ item, manager, now, details = false }: { item: EbdClassRecord; manager: ActivityManager; now: number; details?: boolean }) {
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

  return <article className="min-w-0 space-y-4 rounded-2xl border p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="break-words font-semibold">{item.name}</h3><p className="break-words text-sm text-muted-foreground">{item.teacherName || "Professor a definir"} · {item.room}</p></div><StatusBadge label={enrolled ? "Matrícula ativa" : `${Math.max(0, item.capacity - item.enrolled)} vagas`} tone={enrolled ? "success" : "info"} /></div>
    <p className="text-sm text-muted-foreground">{item.description}</p>
    <div className="flex flex-wrap gap-2">
    {!details && <Button asChild size="sm" variant="outline"><Link href={`/member/ebd/${encodeURIComponent(item.id)}`}>Ver detalhes</Link></Button>}
    {(!enrolled || details) && <Button variant={enrolled ? "outline" : "default"} size="sm" disabled={manager.busy || item.archived || (!enrolled && item.enrolled >= item.capacity)} onClick={() => {
      if (enrolled && !window.confirm(`Cancelar sua matrícula em ${item.name}?`)) return;
      void manager.run(enrolled ? "class.unenroll" : "class.enroll", { classId: item.id });
    }}>{enrolled ? "Cancelar matrícula" : "Matricular-me"}</Button>}
    </div>
    {details && enrolled && <>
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

