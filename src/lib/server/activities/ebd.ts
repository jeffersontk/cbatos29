import { randomUUID } from "node:crypto";
import type { EbdClassRecord, EbdLesson } from "../../activities/types";
import { one, run } from "../db";
import type { Actor } from "../records";
import { boolean, choice, count, field, object, requireAccess, valid } from "../validation";
import {
  activeSelf,
  code,
  eligibleMember,
  getRow,
  identifier,
  interval,
  now,
  previous,
  teacher,
  type Input,
} from "./shared";

export const classRow = (id: string) => getRow<EbdClassRecord>("ebd_classes", id);
export function classManager(actor: Actor, group: EbdClassRecord) {
  requireAccess(teacher(actor, group.teacherId));
}
export function enrolled(classId: string, memberId: string) {
  return Boolean(
    one("SELECT id FROM ebd_enrollments WHERE classId=? AND memberId=? AND status='active'", classId, memberId),
  );
}
function enrollmentCount(id: string) {
  return one<{ n: number }>("SELECT count(*) n FROM ebd_enrollments WHERE classId=? AND status='active'", id)!.n;
}
function saveClass(actor: Actor, input: Input) {
  const old = previous<EbdClassRecord>("ebd_classes", input);
  if (old) classManager(actor, old);
  else requireAccess(actor.admin);
  valid(!old?.archived || actor.admin, "Restaure a turma antes de editar.");
  const teacherId = identifier(input.teacherId ?? old?.teacherId);
  requireAccess(actor.admin || teacherId === old?.teacherId);
  eligibleMember(teacherId, ["admin", "ebd_teacher"]);
  const id = old?.id ?? randomUUID(),
    capacity = count(input.capacity ?? old?.capacity, "a capacidade");
  valid(capacity >= enrollmentCount(id), "A capacidade não comporta os matriculados.");
  run(
    `INSERT INTO ebd_classes(id,name,description,teacherId,capacity,room,visibility) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,teacherId=excluded.teacherId,
    capacity=excluded.capacity,room=excluded.room,visibility=excluded.visibility`,
    id,
    field(input.name ?? old?.name, "nome", true),
    field(input.description ?? old?.description ?? "", "descrição", false, 3000),
    teacherId,
    capacity,
    field(input.room ?? old?.room ?? "", "sala"),
    choice(input.visibility ?? old?.visibility ?? "members", ["members", "public"], "a visibilidade"),
  );
  return id;
}
function enroll(actor: Actor, input: Input, join: boolean) {
  const group = classRow(identifier(input.classId)),
    memberId = identifier(input.memberId ?? actor.id);
  if (memberId !== actor.id) classManager(actor, group);
  else activeSelf(actor);
  if (join) {
    eligibleMember(memberId);
    valid(!group.archived, "Turma arquivada.");
    valid(!enrolled(group.id, memberId), "Matrícula já ativa.");
    valid(enrollmentCount(group.id) < group.capacity, "Turma sem vagas.");
    run(
      `INSERT INTO ebd_enrollments(id,classId,memberId,status) VALUES(?,?,?,'active')
      ON CONFLICT(classId,memberId) DO UPDATE SET status='active'`,
      randomUUID(),
      group.id,
      memberId,
    );
  } else {
    valid(enrolled(group.id, memberId), "Matrícula ativa não encontrada.");
    run("UPDATE ebd_enrollments SET status='cancelled' WHERE classId=? AND memberId=?", group.id, memberId);
  }
  return group.id;
}
function saveLesson(actor: Actor, input: Input) {
  const old = previous<EbdLesson>("ebd_lessons", input);
  const classId = identifier(input.classId ?? old?.classId);
  valid(!old || old.classId === classId, "A turma da aula é fixa.");
  const group = classRow(classId);
  classManager(actor, group);
  valid(!group.archived && !old?.cancelled, "Turma ou aula encerrada.");
  const { startAt, endAt } = interval(input.startAt ?? old?.startAt, input.endAt ?? old?.endAt);
  const id = old?.id ?? randomUUID();
  run(
    `INSERT INTO ebd_lessons(id,classId,title,startAt,endAt,checkinCode,checkinOpen) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title,startAt=excluded.startAt,endAt=excluded.endAt,checkinOpen=excluded.checkinOpen`,
    id,
    classId,
    field(input.title ?? old?.title, "título", true),
    startAt,
    endAt,
    old?.checkinCode ?? code(),
    Number(boolean(input.checkinOpen ?? Boolean(old?.checkinOpen))),
  );
  return id;
}
export function ebdAction(actor: Actor, action: string, p: Input) {
  switch (action) {
    case "class.save":
      return saveClass(actor, object(p.class));
    case "class.archive": {
      requireAccess(actor.admin);
      const group = classRow(identifier(p.id));
      const archived = boolean(p.archived ?? true);
      if (!archived) eligibleMember(group.teacherId, ["admin", "ebd_teacher"]);
      run("UPDATE ebd_classes SET archived=? WHERE id=?", Number(archived), group.id);
      return group.id;
    }
    case "class.enroll":
    case "class.unenroll":
      return enroll(actor, p, action === "class.enroll");
    case "lesson.save":
      return saveLesson(actor, object(p.lesson));
    case "lesson.attendance.bulk": {
      const lesson = getRow<EbdLesson>("ebd_lessons", identifier(p.lessonId));
      const group = classRow(lesson.classId);
      classManager(actor, group);
      valid(!group.archived && !lesson.cancelled, "Aula indisponível.");
      valid(Array.isArray(p.marks) && p.marks.length > 0 && p.marks.length <= 100_000, "Informe a chamada.");
      const marks = (p.marks as unknown[]).map((entry) => {
        const mark = object(entry);
        const memberId = identifier(mark.memberId);
        const present = boolean(mark.present);
        valid(enrolled(group.id, memberId), "Matrícula ativa necessária para todos os alunos.");
        return { memberId, present };
      });
      valid(new Set(marks.map((mark) => mark.memberId)).size === marks.length, "Aluno repetido na chamada.");
      const recordedAt = now();
      for (const mark of marks) run(
        `INSERT INTO ebd_attendance(lessonId,memberId,present,recordedAt) VALUES(?,?,?,?)
        ON CONFLICT(lessonId,memberId) DO UPDATE SET present=excluded.present,recordedAt=excluded.recordedAt`,
        lesson.id, mark.memberId, Number(mark.present), recordedAt,
      );
      return lesson.id;
    }
    case "lesson.cancel": {
      const lesson = getRow<EbdLesson>("ebd_lessons", identifier(p.id));
      classManager(actor, classRow(lesson.classId));
      run("UPDATE ebd_lessons SET cancelled=1,checkinOpen=0 WHERE id=?", lesson.id);
      return lesson.id;
    }
    case "lesson.checkin":
    case "attendance.save": {
      const lesson = getRow<EbdLesson>("ebd_lessons", identifier(p.lessonId));
      const group = classRow(lesson.classId);
      valid(!group.archived && !lesson.cancelled, "Aula indisponível.");
      let memberId = actor.id,
        present = true;
      if (action === "attendance.save") {
        classManager(actor, group);
        memberId = identifier(p.memberId);
        present = boolean(p.present);
      } else {
        activeSelf(actor);
        valid(
          lesson.checkinOpen &&
            Date.now() >= Date.parse(lesson.startAt) - 900000 &&
            Date.now() <= Date.parse(lesson.endAt),
          "Chamada fechada.",
        );
        valid(field(p.code, "código", true, 40).toUpperCase() === lesson.checkinCode, "Código inválido.");
        valid(
          !one("SELECT 1 FROM ebd_attendance WHERE lessonId=? AND memberId=?", lesson.id, memberId),
          "Chamada já registrada.",
        );
      }
      valid(enrolled(group.id, memberId), "Matrícula ativa necessária.");
      run(
        `INSERT INTO ebd_attendance(lessonId,memberId,present,recordedAt) VALUES(?,?,?,?)
        ON CONFLICT(lessonId,memberId) DO UPDATE SET present=excluded.present,recordedAt=excluded.recordedAt`,
        lesson.id,
        memberId,
        Number(present),
        now(),
      );
      return lesson.id + "/" + memberId + "/" + (present ? "presente" : "ausente");
    }
  }
}
