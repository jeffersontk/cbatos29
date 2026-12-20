import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MemberEbdDetailsClient from "../src/components/member/MemberEbdDetailsClient";
import MemberPrivacyCard from "../src/components/member/MemberPrivacyCard";
import MemberActivitiesClient from "../src/components/member/MemberActivitiesClient";
import type { ActivitySnapshot } from "../src/lib/activities/types";

const empty: ActivitySnapshot = { people: [], classes: [], enrollments: [], lessons: [], attendance: [], materials: [], ministries: [], interests: [], volunteers: [], assignments: [], events: [], registrations: [], manualEntries: [], calendar: [], birthdayVisible: false };

test("member activities keep empty states and move birthday consent into profile", () => {
  const html = renderToStaticMarkup(React.createElement(MemberActivitiesClient, { initialData: empty, birthday: "" }));
  assert.match(html, /Nenhuma turma/);
  assert.match(html, /Nenhum evento/);
  assert.match(html, /Nenhum ministério/);
  assert.doesNotMatch(html, /Mostrar meu aniversário/);
  assert.doesNotMatch(html, /Minhas escalas/);
  const privacy = renderToStaticMarkup(React.createElement(MemberPrivacyCard, {initialData: empty, birthday: ""}));
  assert.match(privacy, /Mostrar meu aniversário/);
  assert.match(privacy, /disabled=""/);
  assert.doesNotMatch(html, /Pagamento|R\$/);
});

test("member sees real enrollment, attendance and own event confirmation", () => {
  const data: ActivitySnapshot = { ...empty,
    classes: [{ id: "c1", name: "Fundamentos", description: "Aula bíblica", teacherId: "teacher", teacherName: "Docente", capacity: 10, room: "Sala 1", visibility: "members", archived: false, enrolled: 1 }],
    enrollments: [{ id: "en1", classId: "c1", memberId: "me", memberName: "Membro", status: "active" }],
    events: [{ id: "ev1", title: "Encontro da comunidade", description: "Evento gratuito", location: "Templo", startAt: "2090-12-01T12:00:00Z", endAt: "2090-12-01T16:00:00Z", capacity: 5, status: "published", visibility: "public", registrations: 1, waiting: 0 }],
    registrations: [{ id: "r1", eventId: "ev1", memberId: "me", memberName: "Membro", status: "confirmed", confirmationCode: "CONFIRM-ME", createdAt: "2026-11-24T15:00:00Z", checkedInAt: null }],
  };
  const html = renderToStaticMarkup(React.createElement(MemberActivitiesClient, { initialData: data, birthday: "2000-04-12" }));
  assert.match(html, /Matrícula ativa/);
  assert.match(html, /CONFIRM-ME/);
  assert.match(html, /Cancelar inscrição/);
  assert.match(html, /Fundamentos/);
});

test("early check-in does not inflate frequency and manual absence cannot be self-overwritten", () => {
  const current = Date.parse("2026-11-25T15:00:00Z");
  const data: ActivitySnapshot = { ...empty,
    classes: [{ id: "c1", name: "Fundamentos", description: "", teacherId: "teacher", teacherName: "Docente", capacity: 10, room: "Sala 1", visibility: "members", archived: false, enrolled: 1 }],
    enrollments: [{ id: "en1", classId: "c1", memberId: "me", memberName: "Membro", status: "active" }],
    lessons: [
      { id: "l1", classId: "c1", title: "Started", startAt: "2026-11-25T14:00:00Z", endAt: "2026-11-25T15:30:00Z", checkinOpen: true, cancelled: false },
      { id: "l2", classId: "c1", title: "Upcoming", startAt: "2026-11-25T15:05:00Z", endAt: "2026-11-25T16:00:00Z", checkinOpen: true, cancelled: false },
      { id: "l3", classId: "c1", title: "Manual absence", startAt: "2026-11-25T15:05:00Z", endAt: "2026-11-25T16:00:00Z", checkinOpen: true, cancelled: false },
    ],
    attendance: [
      { lessonId: "l1", memberId: "me", memberName: "Membro", present: true, recordedAt: "2026-11-25T14:00:00Z" },
      { lessonId: "l2", memberId: "me", memberName: "Membro", present: true, recordedAt: "2026-11-25T14:55:00Z" },
      { lessonId: "l3", memberId: "me", memberName: "Membro", present: false, recordedAt: "2026-11-25T14:55:00Z" },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(MemberEbdDetailsClient, { initialData: {...data, generatedAt: current}, classId: "c1" }));
  assert.match(html, /100% de frequência/);
  assert.doesNotMatch(html, /Código informado pelo professor/);
});


test("serving members see their schedule ahead of events and EBD", () => {
  const data: ActivitySnapshot = {...empty, volunteers: [{id:"v",ministryId:"m",memberId:"me",memberName:"Membro",role:"Som",active:true}]};
  const html = renderToStaticMarkup(React.createElement(MemberActivitiesClient, {initialData:data}));
  assert.ok(html.indexOf('id="member-serving"') < html.indexOf('id="member-events"'));
  assert.ok(html.indexOf('id="member-events"') < html.indexOf('id="member-ebd"'));
  const privacy = renderToStaticMarkup(React.createElement(MemberPrivacyCard, {initialData: {...empty,birthdayVisible:true},birthday:""}));
  assert.doesNotMatch(privacy, /disabled=""/);
  assert.match(privacy, /checked=""/);
});


test("EBD cards link to details without expanding lessons and ministry interest needs no input", () => {
  const data: ActivitySnapshot = {...empty,
    classes: [{id:"class", name:"Turma",description:"Estudos",teacherId:"teacher",teacherName:"Docente",capacity:20,enrolled:1,room:"Sala",visibility:"members",archived:false}],
    enrollments: [{id:"en",classId:"class",memberId:"me",memberName:"Membro",status:"active"}],
    ministries: [{id:"ministry",name:"Louvor",description:"Música",leaderId:"leader",leaderName:"Líder",openRoles:[],archived:false,volunteers:0}]
  };
  const html = renderToStaticMarkup(React.createElement(MemberActivitiesClient,{initialData:data}));
  assert.match(html, /href="\/portal\/ebd\/class"/);
  assert.match(html, /Ver detalhes/);
  assert.match(html, /Quero servir/);
  assert.doesNotMatch(html, /Sua disponibilidade|<textarea|Cancelar matrícula|Aulas e presença|Materiais da turma|Presenças:/);
  const details = renderToStaticMarkup(React.createElement(MemberEbdDetailsClient,{initialData:data,classId:"class"}));
  assert.match(details, /Aulas e presença/);
  assert.match(details, /role="tab"[^>]*>Materiais/);
  assert.match(details, /Cancelar matrícula/);
});

 test("legacy profile birthday enables consent and missing birthday has a correction link", () => {
  const html = renderToStaticMarkup(React.createElement(MemberPrivacyCard, {initialData: empty, birthday: "12 de abril"}));
  assert.doesNotMatch(html, /disabled=""/);
  const missing = renderToStaticMarkup(React.createElement(MemberPrivacyCard, {initialData: empty, birthday: ""}));
  assert.match(missing, /href="#profile-birthday"/);
 });
