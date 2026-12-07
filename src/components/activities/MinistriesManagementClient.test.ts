import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { ActivitySnapshot, MinistryRecord } from "@/lib/activities/types";
import type { AppSession } from "@/lib/auth/session";
import MinistriesManagementClient from "./MinistriesManagementClient";
import { MinistryAssignmentForm, MinistryDetailsForm } from "./MinistryForms";

const leader: AppSession = {
  memberId: "leader", name: "Liderança", email: "lideranca@example.test", roles: ["ministry_leader"], source: "staff",
};

const ministry: MinistryRecord = {
  id: "own", leaderId: "leader", leaderName: "Liderança", name: "Ministério de Recepção", description: "Acolhimento",
  openRoles: ["Recepção"], archived: false, volunteers: 2,
};

const initialData: ActivitySnapshot = {
  people: [], classes: [], enrollments: [], lessons: [], attendance: [], materials: [],
  ministries: [ministry, { ...ministry, id: "other-ministry", leaderId: "other", name: "Equipe de outra liderança" }],
  interests: [], events: [], registrations: [], manualEntries: [], calendar: [], birthdayVisible: false,
  volunteers: [
    { id: "volunteer", ministryId: ministry.id, memberId: "initial", memberName: "Pessoa escalada", role: "Recepção", active: true },
    { id: "alternate", ministryId: ministry.id, memberId: "reserve", memberName: "Pessoa disponível", role: "Recepção", active: true },
  ],
  assignments: [{ id: "shift", ministryId: ministry.id, memberId: "initial", memberName: "Pessoa escalada", role: "Recepção",
    startAt: "2099-01-01T13:00:00Z", endAt: "2099-01-01T14:00:00Z", notes: "", status: "replacement" }],
};

test("a liderança vê sua equipe e pode atender pedidos de substituição", () => {
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData, session: leader }));
  assert.equal(markup.includes("Ministério de Recepção"), true);
  assert.equal(markup.includes("Equipe de outra liderança"), false);
  assert.equal(markup.includes("Novo ministério"), false);
  assert.equal(markup.includes("Arquivar ministério"), false);
  assert.equal(markup.includes("Substituição solicitada"), true);
  assert.equal(markup.includes("Substituir voluntário"), true);
});

test("detalhes da administração mostram apenas o ministério escolhido com controle de arquivo", () => {
  const session: AppSession = { ...leader, roles: ["admin"] };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData, session }));
  assert.equal(markup.includes("Equipe de outra liderança"), false);
  assert.equal(markup.includes("Novo ministério"), false);
  assert.equal(markup.includes("Todos os ministérios"), true);
  assert.equal(markup.includes("Arquivar ministério"), true);
});

 test("subliderança recebe apenas controles de escalas pelas capacidades", () => {
  const data = { ...initialData, ministries: [{ ...ministry, leaderId: "other", canManagePeople: false, canManageSettings: false, canManageSchedule: true }] };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData: data, session: { ...leader, roles: ["ministry_subleader"] } }));
  assert.ok(markup.includes("Nova escala"));
  assert.ok(!markup.includes("Editar ministério"));
  assert.ok(!markup.includes("Editar vínculo"));
});

test("capacidade negada prevalece sobre vínculo legado de liderança", () => {
  const data = { ...initialData, ministries: [{ ...ministry, canManagePeople: false, canManageSettings: false, canManageSchedule: false }] };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData: data, session: leader }));
  assert.ok(!markup.includes("Nova escala"));
  assert.ok(!markup.includes("Editar ministério"));
});

test("líder do subgrupo gerencia somente escalas de seus grupos", () => {
  const group = { id: "own-group", ministryId: ministry.id, name: "Equipe própria", leaderId: "leader", leaderName: leader.name, archived: false, canManageSchedule: true };
  const data: ActivitySnapshot = { ...initialData,
    ministries: [{ ...ministry, leaderId: "other", canManagePeople: false, canManageSettings: false, canManageSchedule: true }],
    ministryGroups: [group, { ...group, id: "other-group", name: "Outra equipe", canManageSchedule: false }],
    ministryGroupMembers: [{ groupId: group.id, memberId: "initial", memberName: "Pessoa escalada" }],
    assignments: [{ ...initialData.assignments[0], groupId: group.id }, { ...initialData.assignments[0], id: "other-shift", groupId: "other-group" }],
  };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData: data, session: leader }));
  assert.equal((markup.match(/>Editar escala</g) ?? []).length, 1);
  assert.ok(!markup.includes("Editar vínculo"));
  assert.ok(!markup.includes("Novo subgrupo"));
  assert.ok(!markup.includes("Adicionar integrante"));
});

test("liderança geral pode arquivar no detalhe e voltar ao catálogo para criação", () => {
  const data: ActivitySnapshot = { ...initialData, ministries: [{ ...ministry, canManagePeople: true, canManageSchedule: true, canManageSettings: true }] };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData: data, session: { ...leader, roles: ["ministries_general_leader"] } }));
  assert.ok(markup.includes("Todos os ministérios"));
  assert.ok(!markup.includes("Novo ministério"));
  assert.ok(markup.includes("Arquivar ministério"));
});

test("formulário de escala limita voluntários aos integrantes do subgrupo", () => {
  const markup = renderToStaticMarkup(createElement(MinistryAssignmentForm, {
    ministry, activeVolunteers: initialData.volunteers, groups: [{ id: "group", ministryId: ministry.id, name: "Equipe", leaderId: "leader", leaderName: "Liderança", archived: false }],
    groupMembers: [{ groupId: "group", memberId: "initial" }], allowUngrouped: false, replace: false, busy: false,
    save: async () => {}, cancel: () => {},
  }));
  assert.ok(markup.includes("Pessoa escalada"));
  assert.ok(!markup.includes("Pessoa disponível"));
  assert.ok(!markup.includes("Todo o ministério"));
});

test("escala de subgrupo indisponível não muda silenciosamente para todo ministério", () => {
  const markup = renderToStaticMarkup(createElement(MinistryAssignmentForm, {
    ministry, assignment: { ...initialData.assignments[0], groupId: "archived-group" }, activeVolunteers: initialData.volunteers,
    groups: [], groupMembers: [], replace: false, busy: false, save: async () => {}, cancel: () => {},
  }));
  assert.ok(markup.includes('value="archived-group" disabled="" selected=""'));
  assert.ok(markup.includes("Subgrupo indisponível"));
  assert.ok(!markup.includes("Pessoa disponível"));
});

test("formulário de ministério não apresenta sublíder nem reatribui responsável para liderança local", () => {
  const markup = renderToStaticMarkup(createElement(MinistryDetailsForm, { ministry,
    leaders: [], isAdmin: false, busy: false,
    save: async () => {}, cancel: () => {},
  }));
  assert.ok(!markup.includes('name="subLeaderId"'));
  assert.ok(!markup.includes("Sem sublíder"));
  assert.ok(!markup.includes('name="leaderId"'));
});

test("resumo do ministério apresenta somente identificação, responsável e ações",()=>{
  const data={...initialData,ministries:[{...ministry,subLeaderName:"Linha de sublíder antiga",description:"Descrição fora do resumo"}]};
  const markup=renderToStaticMarkup(createElement(MinistriesManagementClient,{initialData:data,session:leader,ministryId:ministry.id}));
  assert.ok(markup.includes(ministry.name));
  assert.ok(markup.includes("Responsável ·"));
  assert.ok(markup.includes('aria-label="Ações do ministério"'));
  assert.ok(!markup.includes("Linha de sublíder antiga"));
  assert.ok(!markup.includes("Descrição fora do resumo"));
});


test("voluntários usam tabela desktop e cards mobile com uma paginação compartilhada", () => {
  const volunteers = Array.from({length: 21}, (_, index) => ({id: String(index), ministryId: ministry.id, memberId: String(index), memberName: `Integrante ${String(index + 1).padStart(2, "0")}`, role: "Recepção", active: true}));
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, {initialData: {...initialData, volunteers}, session: leader}));
  assert.match(markup, /<table/);
  assert.match(markup, /hidden md:block/);
  assert.match(markup, /space-y-3 md:hidden/);
  assert.match(markup, /Página 1 de 3/);
  assert.match(markup, /Integrante 10/);
  assert.doesNotMatch(markup, /Integrante 11/);
  assert.match(markup, /Ver interessados/);
  assert.doesNotMatch(markup, /Nenhum interesse registrado/);
});

test("paginação dos voluntários continua visível com apenas uma página", () => {
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, {initialData, session: leader}));
  assert.match(markup, /Voluntários: paginação inferior/);
  assert.doesNotMatch(markup, /Voluntários: paginação superior/);
  assert.match(markup, /Página 1 de 1/);
  assert.match(markup, /disabled=""[^>]*aria-label="Próxima página de Voluntários"|aria-label="Próxima página de Voluntários"[^>]*disabled=""/);
});
