import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import EbdManagementClient from "../src/components/activities/EbdManagementClient";
import EventsManagementClient from "../src/components/activities/EventsManagementClient";
import type { ActivitySnapshot, EbdClassRecord } from "../src/lib/activities/types";
import type { AppSession } from "../src/lib/auth/session";

const teacher: AppSession = {
  memberId: "teacher", roles: ["ebd_teacher"], name: "Professora", email: "teacher@example.test", source: "staff",
};
const admin: AppSession = { ...teacher, memberId: "admin", roles: ["admin"] };
const managed: EbdClassRecord = {
  id: "own", name: "Turma sob responsabilidade", description: "", teacherId: "teacher", teacherName: "Professora",
  capacity: 12, room: "Sala 1", visibility: "public", archived: false, enrolled: 3,
};
const initialData: ActivitySnapshot = {
  people: [], classes: [managed, { ...managed, id: "other", teacherId: "other", name: "Turma de outra pessoa" }],
  enrollments: [], lessons: [], attendance: [], materials: [], ministries: [], interests: [], volunteers: [],
  assignments: [], manualEntries: [], calendar: [], birthdayVisible: false,
  events: [{
    id: "event", title: "Encontro local", description: "", location: "Salão", startAt: "2026-12-20T14:00:00.000Z",
    endAt: "2026-12-20T15:00:00.000Z", capacity: 10, status: "published", visibility: "members",
    registrations: 10, waiting: 2, canManage:true,
  }],
  registrations: [],
};

test("EBD management lists only assigned classes for the teacher and reserves creating classes for admins", () => {
  const teacherPage = renderToStaticMarkup(createElement(EbdManagementClient, { initialData, session: teacher }));
  const adminPage = renderToStaticMarkup(createElement(EbdManagementClient, { initialData, session: admin }));
  assert.match(teacherPage, /Turma sob responsabilidade/);
  assert.doesNotMatch(teacherPage, /Turma de outra pessoa|Nova turma/);
  assert.match(adminPage, /Turma de outra pessoa/);
  assert.match(adminPage, /Nova turma/);
});

test("events management surfaces live registrations and the waiting count for a free event", () => {
  const page = renderToStaticMarkup(createElement(EventsManagementClient, { initialData }));
  assert.match(page, /Encontro local/);
  assert.match(page, /10 de 10 vagas ocupadas/);
  assert.match(page, /2 na lista de espera/);
  assert.doesNotMatch(page, /Pagamento/);
});
