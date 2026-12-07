import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MinistryAssignmentForm, MinistryDetailsForm, MinistryVolunteerForm } from "../src/components/activities/MinistryForms";
import MinistryRolesPanel from "../src/components/activities/MinistryRolesPanel";
import type { MinistryRecord, ServingAssignmentRecord } from "../src/lib/activities/types";

const ministry = { id: "ministry", name: "Recepção", openRoles: ["Porta", "Acolhimento"] } as MinistryRecord;
const props = { ministry, activeVolunteers: [], replace: false, busy: false, save: async () => {}, cancel: () => {} };

test("new schedules offer four independent services, date and registered roles", () => {
  const html = renderToStaticMarkup(createElement(MinistryAssignmentForm, props));
  assert.equal((html.match(/name="services"/g) ?? []).length, 4);
  for (const time of ["09:00", "10:45", "17:00", "19:30"]) assert.ok(html.includes(time));
  assert.match(html, /type="date"/);
  assert.doesNotMatch(html, /durationMinutes/);
  assert.match(html, /A mesma pessoa não pode atuar em ministérios diferentes no mesmo encontro e data/);
  assert.match(html, /<select[^>]*name="role"/);
  assert.doesNotMatch(html, /datetime-local/);
});

test("existing schedules preserve individual dates and historical function", () => {
  const assignment = { id: "old", role: "Função histórica", startAt: "2026-12-01T12:00:00Z", endAt: "2026-12-01T13:00:00Z" } as ServingAssignmentRecord;
  const html = renderToStaticMarkup(createElement(MinistryAssignmentForm, { ...props, assignment }));
  assert.equal((html.match(/datetime-local/g) ?? []).length, 2);
  assert.match(html, /Função histórica/);
  assert.doesNotMatch(html, /name="services"/);
});

test("empty catalog prevents new schedules and ministry details have no duplicate catalog editor", () => {
  const html = renderToStaticMarkup(createElement(MinistryAssignmentForm, { ...props, ministry: { ...ministry, openRoles: [] } }));
  assert.match(html, /Cadastre ao menos uma função/);
  assert.match(html, /<button[^>]*type="submit"[^>]*disabled/);
  const details = renderToStaticMarkup(createElement(MinistryDetailsForm, { ministry, leaders: [], isAdmin: false, busy: false, save: async () => {}, cancel: () => {} }));
  assert.doesNotMatch(details, /name="roles"/);
});

test("role catalog is visible to everyone but editing belongs to authorized leadership", () => {
  const panel = { ministry, busy: false, run: async () => null };
  const reader = renderToStaticMarkup(createElement(MinistryRolesPanel, { ...panel, canManage: false }));
  const leader = renderToStaticMarkup(createElement(MinistryRolesPanel, { ...panel, canManage: true }));
  assert.match(reader, /Porta/);
  assert.doesNotMatch(reader, /Editar funções|<textarea/);
  assert.match(leader, /Editar funções/);
});

test("group leaders can only select volunteers in their scoped group", () => {
  const html = renderToStaticMarkup(createElement(MinistryAssignmentForm, {
    ...props, allowUngrouped: false,
    groups: [{ id: "own", ministryId: ministry.id, name: "Equipe própria", leaderId: "leader", leaderName: "Líder", archived: false }],
    groupMembers: [{ groupId: "own", memberId: "eligible" }],
    activeVolunteers: [
      { id: "v1", ministryId: ministry.id, memberId: "eligible", memberName: "Elegível", role: "Porta", active: true },
      { id: "v2", ministryId: ministry.id, memberId: "other", memberName: "Fora do escopo", role: "Porta", active: true },
    ],
  }));
  assert.match(html, /Elegível/);
  assert.doesNotMatch(html, /Fora do escopo|Todo o ministério/);
});

test("volunteer links select registered or historical roles and offer a fixed fallback for empty catalogs", () => {
  const link = { ministry, candidates: [], busy: false, save: async () => {}, cancel: () => {} };
  const html = renderToStaticMarkup(createElement(MinistryVolunteerForm, link));
  assert.match(html, /<select[^>]*name="role"/);
  assert.doesNotMatch(html, /<input[^>]*name="role"|datalist/);
  const historical = renderToStaticMarkup(createElement(MinistryVolunteerForm, { ...link, volunteer: { id: "v", ministryId: ministry.id, memberId: "member", memberName: "Pessoa", role: "Função anterior", active: true } }));
  assert.match(historical, /Função anterior/);
  const empty = renderToStaticMarkup(createElement(MinistryVolunteerForm, { ...link, ministry: { ...ministry, openRoles: [] } }));
  assert.match(empty, /value="Voluntário" selected=""/);
});
