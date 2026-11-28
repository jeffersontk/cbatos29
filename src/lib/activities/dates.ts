const zone = "America/Sao_Paulo";
const wall = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function localFromIso(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = Object.fromEntries(wall.formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function isoFromLocal(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return "";
  const naive = new Date(value + ":00.000Z");
  if (!Number.isFinite(naive.getTime())) return "";
  const asLocal = localFromIso(naive.toISOString());
  const offset = new Date(asLocal + ":00.000Z").getTime() - naive.getTime();
  const candidate = new Date(naive.getTime() - offset);
  return localFromIso(candidate.toISOString()) === value ? candidate.toISOString() : "";
}

export function formatActivityDate(iso: string) {
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("pt-BR", { timeZone: zone, dateStyle: "short", timeStyle: "short" }).format(date) : "Data a definir";
}

export function calendarDateRange(now = new Date()) {
  const from = localFromIso(now.toISOString()).slice(0, 10);
  const lastDay = new Date(`${from}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 89);
  return { from, to: lastDay.toISOString().slice(0, 10) };
}
