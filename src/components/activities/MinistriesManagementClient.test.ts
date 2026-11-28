import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { ActivitySnapshot, MinistryRecord } from "@/lib/activities/types";
import type { AppSession } from "@/lib/auth/session";
import MinistriesManagementClient from "./MinistriesManagementClient";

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

test("a administração vê todos os ministérios e tem controles de criação e arquivo", () => {
  const session: AppSession = { ...leader, roles: ["admin"] };
  const markup = renderToStaticMarkup(createElement(MinistriesManagementClient, { initialData, session }));
  assert.equal(markup.includes("Equipe de outra liderança"), true);
  assert.equal(markup.includes("Novo ministério"), true);
  assert.equal(markup.includes("Arquivar ministério"), true);
});
