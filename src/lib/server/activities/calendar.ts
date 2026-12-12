import { birthdayMonthDay } from "../../activities/birthday";
import { randomUUID } from "node:crypto";
import type { ActivityCalendarItem, ActivitySnapshot, ManualCalendarEntry } from "../../activities/types";
import { all, run } from "../db";
import type { Actor } from "../records";
import { boolean, choice, field, object, requireAccess, valid } from "../validation";
import { day, getRow, identifier, instant, interval, previous, type Input } from "./shared";

const DAY = 86400000;
const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
// Use UTC getters on a surrogate Date to perform calendar arithmetic in São Paulo.
function wall(epoch: number) {
  const parts = Object.fromEntries(formatter.formatToParts(epoch).map((p) => [p.type, p.value]));
  return Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day,
    +parts.hour,
    +parts.minute,
    +parts.second,
    ((epoch % 1000) + 1000) % 1000,
  );
}
function utc(local: number) {
  let guess = local + 3 * 3600000;
  for (let i = 0; i < 3; i++) {
    const diff = local - wall(guess);
    if (!diff) return guess;
    guess += diff;
  }
  return NaN;
}
function localDate(value: unknown) {
  const text = field(value, "data", true, 40);
  return text.length === 10 ? day(text) : new Date(wall(Date.parse(instant(text)))).toISOString().slice(0, 10);
}
export interface ActivityRange {
  from?: string | null;
  to?: string | null;
}
function startOfLocalDay(local: number) {
  const midnight = utc(local);
  if (Number.isFinite(midnight)) return midnight;
  // A daylight-saving change can skip midnight. Find the first instant on that local date.
  let low = local - DAY / 2,
    high = local + DAY / 2;
  while (high - low > 1) {
    const midpoint = Math.floor((low + high) / 2);
    if (wall(midpoint) < local) low = midpoint;
    else high = midpoint;
  }
  return high;
}
function boundary(value: string, end: boolean) {
  if (value.length !== 10) return Date.parse(instant(value));
  return startOfLocalDay(Date.parse(day(value) + "T00:00:00Z") + (end ? DAY : 0));
}
export function resolveRange(range?: ActivityRange) {
  const start = range?.from
    ? boundary(range.from, false)
    : startOfLocalDay(Math.floor(wall(Date.now()) / DAY) * DAY);
  const end = range?.to ? boundary(range.to, true) : start + 90 * DAY;
  valid(
    Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      (end - start <= 366 * DAY ||
        (range?.from?.length === 10 && range?.to?.length === 10 && wall(end) - wall(start) <= 366 * DAY)),
    "Escolha um intervalo de até 366 dias.",
  );
  return { start, end };
}
export function calendarAction(actor: Actor, action: string, p: Input) {
  if (action === "calendar.birthday") {
    const visible = boolean(p.visible);
    const member = getRow<{birthday: string}>("members", actor.id);
    valid(!visible || birthdayMonthDay(member.birthday), "Preencha e salve um aniversário válido no perfil antes de exibi-lo na agenda.");
    run(
      "INSERT INTO birthday_preferences VALUES(?,?) ON CONFLICT(memberId) DO UPDATE SET visible=excluded.visible",
      actor.id,
      Number(visible),
    );
    return actor.id;
  }
  if (action !== "calendar.save" && action !== "calendar.delete") return;
  requireAccess(actor.admin);
  if (action === "calendar.delete") {
    const entry = getRow<ManualCalendarEntry>("calendar_entries", identifier(p.id));
    requireAccess(entry.visibility !== "private" || entry.ownerId === actor.id);
    run("DELETE FROM calendar_entries WHERE id=?", entry.id);
    return entry.id;
  }
  const input = object(p.entry),
    old = previous<ManualCalendarEntry>("calendar_entries", input);
  requireAccess(!old || old.visibility !== "private" || old.ownerId === actor.id);
  const { startAt, endAt } = interval(input.startAt ?? old?.startAt, input.endAt ?? old?.endAt);
  const recurrence = choice(
    input.recurrence ?? old?.recurrence ?? "none",
    ["none", "weekly", "monthly"],
    "a recorrência",
  );
  const until = recurrence === "none" ? null : localDate(input.until ?? old?.until);
  if (until) {
    const first = Date.parse(localDate(startAt) + "T00:00:00Z"),
      last = Date.parse(until + "T00:00:00Z");
    const limit = new Date(first);
    limit.setUTCFullYear(limit.getUTCFullYear() + 1);
    valid(last >= first && last <= limit.getTime(), "A recorrência deve terminar em até um ano.");
  }
  const id = old?.id ?? randomUUID();
  const visibility = choice(input.visibility ?? old?.visibility ?? "members", ["public", "members", "private"], "a visibilidade");
  requireAccess(visibility !== "private" || !old || old.ownerId === actor.id);
  run(
    `INSERT INTO calendar_entries(id,title,details,startAt,endAt,visibility,category,recurrence,until,ownerId) VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title,details=excluded.details,startAt=excluded.startAt,endAt=excluded.endAt,
    visibility=excluded.visibility,category=excluded.category,recurrence=excluded.recurrence,until=excluded.until`,
    id,
    field(input.title ?? old?.title, "título", true),
    field(input.details ?? old?.details ?? "", "detalhes", false, 3000),
    startAt,
    endAt,
    visibility,
    choice(input.category ?? old?.category ?? "Outro", ["Culto", "Reunião", "Outro"], "a categoria"),
    recurrence,
    until,
    old?.ownerId ?? actor.id,
  );
  return id;
}
export function deriveCalendar(
  s: ActivitySnapshot,
  actorId: string | undefined,
  range: ReturnType<typeof resolveRange>,
) {
  const result: ActivityCalendarItem[] = [];
  function add(item: ActivityCalendarItem) {
    if (Date.parse(item.startAt) < range.end && Date.parse(item.endAt) > range.start) result.push(item);
  }
  for (const e of s.manualEntries) {
    const addOccurrence = (start: number) => {
      if (!Number.isFinite(start)) return;
      const startAt = new Date(start).toISOString();
      add({
        id: e.id + "-" + startAt,
        sourceId: e.id,
        source: "manual",
        title: e.title,
        details: e.details,
        startAt,
        endAt: new Date(start + Date.parse(e.endAt) - Date.parse(e.startAt)).toISOString(),
        category: e.category,
        visibility: e.visibility,
      });
    };
    addOccurrence(Date.parse(e.startAt));
    if (e.recurrence === "none" || !e.until) continue;
    const origin = new Date(wall(Date.parse(e.startAt))),
      until = Date.parse(e.until + "T23:59:59.999Z");
    for (let n = 1; n <= 53; n++) {
      const next = new Date(origin);
      if (e.recurrence === "weekly") next.setUTCDate(origin.getUTCDate() + n * 7);
      else {
        next.setUTCMonth(origin.getUTCMonth() + n);
        if (next.getUTCDate() !== origin.getUTCDate()) continue;
      }
      if (next.getTime() > until) break;
      addOccurrence(utc(next.getTime()));
    }
  }
  for (const e of s.events)
    if (e.status === "published")
      add({
        id: "event-" + e.id,
        source: "event",
        sourceId: e.id,
        title: e.title,
        details: e.location,
        startAt: e.startAt,
        endAt: e.endAt,
        category: "Evento",
        visibility: e.visibility,
      });
  const classes = new Map(s.classes.map((c) => [c.id, c]));
  for (const l of s.lessons) {
    const c = classes.get(l.classId);
    if (c && !c.archived && !l.cancelled)
      add({
        id: "ebd-" + l.id,
        source: "ebd",
        sourceId: l.id,
        title: l.title,
        details: c.name,
        startAt: l.startAt,
        endAt: l.endAt,
        category: "EBD",
        visibility: c.visibility,
      });
  }
  for (const a of s.assignments)
    if (a.memberId === actorId && a.status !== "cancelled")
      add({
        id: "serving-" + a.id,
        source: "serving",
        sourceId: a.id,
        title: a.role,
        details: a.notes,
        startAt: a.startAt,
        endAt: a.endAt,
        category: "Escala",
        visibility: "private",
      });
  if (actorId) {
    const birthdays = all<{
      id: string;
      name: string;
      birthday: string;
    }>(`SELECT m.id,m.name,m.birthday FROM birthday_preferences b JOIN members m
      ON m.id=b.memberId WHERE visible=1 AND m.archived=0 AND m.approved=1`);
    const firstYear = new Date(wall(range.start)).getUTCFullYear(),
      lastYear = new Date(wall(range.end)).getUTCFullYear();
    for (const m of birthdays) {
      const monthDay = birthdayMonthDay(m.birthday);
      if (!monthDay) continue;
      for (let y = firstYear; y <= lastYear; y++) {
        const date = y + monthDay,
          stamp = Date.parse(date + "T00:00:00Z");
        if (new Date(stamp).toISOString().slice(0, 10) !== date) continue;
        const start = startOfLocalDay(stamp),
          end = startOfLocalDay(stamp + DAY);
        if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
        add({
          id: "birthday-" + m.id + "-" + y,
          source: "birthday",
          sourceId: m.id,
          title: "Aniversário de " + m.name,
          details: "",
          startAt: new Date(start).toISOString(),
          endAt: new Date(end).toISOString(),
          visibility: "members",
          category: "Aniversário",
        });
      }
    }
  }
  return result.sort((a, b) => a.startAt.localeCompare(b.startAt) || a.title.localeCompare(b.title, "pt-BR"));
}
