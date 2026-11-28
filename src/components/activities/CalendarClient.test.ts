import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { calendarDateRange } from "@/lib/activities/dates";
import type { ActivityCalendarItem, ActivitySnapshot } from "@/lib/activities/types";
import CalendarClient from "./CalendarClient";

const item: ActivityCalendarItem = {
  id: "public", sourceId: "published", title: "Culto publicado", details: "Encontro comunitário",
  startAt: "2026-11-24T22:00:00.000Z", endAt: "2026-11-24T23:00:00.000Z",
  visibility: "public", category: "Culto", source: "manual",
};

const data: ActivitySnapshot = {
  people: [], classes: [], enrollments: [], lessons: [], attendance: [], materials: [], ministries: [],
  interests: [], volunteers: [], assignments: [], events: [], registrations: [], manualEntries: [], birthdayVisible: false,
  calendar: [item, { ...item, id: "restricted", title: "Reunião reservada", visibility: "private" }],
};

const initialRange = { from: "2026-11-24", to: "2027-02-21" };

test("o período padrão cobre 90 dias do calendário de São Paulo", () => {
  assert.deepEqual(calendarDateRange(new Date("2026-11-24T02:59:59Z")), { from: "2026-11-23", to: "2027-02-20" });
});

test("o calendário público apresenta o filtro de data e só exibe compromissos públicos", () => {
  const markup = renderToStaticMarkup(createElement(CalendarClient, { initialData: data, initialRange, publicView: true }));

  assert.equal(markup.includes("Data inicial"), true);
  assert.equal(markup.includes("Culto publicado"), true);
  assert.equal(markup.includes("19:00"), true);
  assert.equal(markup.includes("Reunião reservada"), false);
  assert.equal(markup.includes("Compromissos manuais"), false);
});

test("somente administradores recebem o editor de compromissos", () => {
  const operational = renderToStaticMarkup(createElement(CalendarClient, { initialData: data, initialRange }));
  const admin = renderToStaticMarkup(createElement(CalendarClient, { initialData: data, initialRange, canEdit: true }));

  assert.equal(operational.includes("Salvar compromisso"), false);
  assert.equal(admin.includes("Salvar compromisso"), true);
});
