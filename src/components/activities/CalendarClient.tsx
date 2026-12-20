"use client";

import Link from "next/link";
import CalendarMonth, {calendarDateLabel} from "./CalendarMonth";
import {itemsOnDay,monthRange,monthDays,validMonth} from "@/lib/activities/calendar-view";
import {useQueryState} from "@/hooks/useQueryState";
import { useEffect,useRef,useState, type FormEvent } from "react";
import { CalendarDays, Search } from "lucide-react";

import PaginatedList from "@/components/common/PaginatedList";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { ActivityCalendarItem, ActivitySnapshot, ManualCalendarEntry } from "@/lib/activities/types";

import {
  ActivityFeedback, ActivityField, ActivityInput, ActivitySelect, formatActivityDate, isoFromLocal,
  localFromIso, useActivityData, type ActivityManager,
} from "./ActivityControls";

const sources = {
  manual: "Agenda manual",
  event: "Eventos",
  ebd: "EBD",
  serving: "Escalas",
  birthday: "Aniversários",
} satisfies Record<ActivityCalendarItem["source"], string>;

const visibility = { public: "Público", members: "Membros", private: "Privado" } as const;
const categories: ManualCalendarEntry["category"][] = ["Culto", "Reunião", "Outro"];
const calendarDay = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

export type CalendarSourceLinks = Partial<Record<ActivityCalendarItem["source"], string>>;

function value(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

function searchable(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

function recurrenceLimit(startAt: string) {
  const date = new Date(`${startAt.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return undefined;
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function CalendarEntryForm({
  entry, busy, save, remove,
}: {
  entry?: ManualCalendarEntry;
  busy: boolean;
  save: (entry: Partial<ManualCalendarEntry>) => Promise<void>;
  remove: (entry: ManualCalendarEntry) => Promise<void>;
}) {
  const [start, setStart] = useState(entry ? localFromIso(entry.startAt) : "");
  const [recurrence, setRecurrence] = useState<ManualCalendarEntry["recurrence"]>(entry?.recurrence ?? "none");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const end = value(form, "endAt");
    void save({
      id: entry?.id,
      title: value(form, "title"),
      details: value(form, "details"),
      startAt: entry && start === localFromIso(entry.startAt) ? entry.startAt : isoFromLocal(start),
      endAt: entry && end === localFromIso(entry.endAt) ? entry.endAt : isoFromLocal(end),
      visibility: value(form, "visibility") as ManualCalendarEntry["visibility"],
      category: value(form, "category") as ManualCalendarEntry["category"],
      recurrence,
      until: recurrence === "none" ? null : value(form, "until"),
    });
  }

  const endDate = entry?.until?.length === 10 ? entry.until : localFromIso(entry?.until ?? "").slice(0, 10);

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <fieldset disabled={busy} className="space-y-4">
        <ActivityInput label="Título" name="title" defaultValue={entry?.title} required />
        <ActivityField label="Descrição">
          <Textarea name="details" defaultValue={entry?.details} rows={3} />
        </ActivityField>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <ActivityInput label="Início" name="startAt" type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required />
          <ActivityInput label="Término" name="endAt" type="datetime-local" defaultValue={entry && localFromIso(entry.endAt)} min={start || undefined} required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ActivityField label="Visibilidade">
            <ActivitySelect name="visibility" defaultValue={entry?.visibility ?? "members"}>
              {Object.entries(visibility).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </ActivitySelect>
          </ActivityField>
          <ActivityField label="Categoria">
            <ActivitySelect name="category" defaultValue={entry?.category ?? "Outro"}>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </ActivitySelect>
          </ActivityField>
        </div>
        <ActivityField label="Recorrência">
          <ActivitySelect name="recurrence" value={recurrence} onChange={(event) => setRecurrence(event.target.value as ManualCalendarEntry["recurrence"])}>
            <option value="none">Sem repetição</option>
            <option value="weekly">Semanal</option>
            <option value="monthly">Mensal</option>
          </ActivitySelect>
        </ActivityField>
        {recurrence !== "none" && (
          <ActivityInput label="Repetir até" name="until" type="date" defaultValue={endDate} min={start.slice(0, 10) || undefined} max={recurrenceLimit(start)} required />
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? "Processando…" : "Salvar compromisso"}</Button>
          {entry && (
            <Button type="button" variant="outline" onClick={() => void remove(entry)}>Excluir compromisso</Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function ManualCalendarEditor({
  activity, selectedId, select, actionStarted, showFeedback,
}: {
  activity: ActivityManager;
  selectedId: string;
  select: (id: string) => void;
  actionStarted: () => void;
  showFeedback: boolean;
}) {
  const [formVersion, setFormVersion] = useState(0);
  const selected = activity.data.manualEntries.find((entry) => entry.id === selectedId);
  const { busy, run } = activity;

  async function save(entry: Partial<ManualCalendarEntry>) {
    actionStarted();
    const result = await run("calendar.save", { entry });
    if (result) {
      select("");
      setFormVersion((version) => version + 1);
    }
  }

  async function remove(entry: ManualCalendarEntry) {
    const suffix = entry.recurrence === "none" ? "" : " e todas as repetições";
    if (!window.confirm(`Excluir ${entry.title}${suffix}?`)) return;
    actionStarted();
    const result = await run("calendar.delete", { id: entry.id });
    if (result) select("");
  }

  return (
    <Card id="manual-calendar-editor" className="scroll-mt-24 border-border/70">
      <CardHeader>
        <CardTitle className="text-xl">Compromissos manuais</CardTitle>
        <CardDescription>As datas seguem o horário de São Paulo. Alterações numa recorrência afetam toda a série.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {activity.data.manualEntries.length > 0 && (
          <ActivityField label="Compromisso para editar">
            <ActivitySelect value={selected?.id ?? ""} onChange={(event) => select(event.target.value)} disabled={busy}>
              <option value="">Novo compromisso</option>
              {activity.data.manualEntries.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.title} · {formatActivityDate(entry.startAt)}</option>
              ))}
            </ActivitySelect>
          </ActivityField>
        )}
        <CalendarEntryForm key={`${selected?.id ?? "new"}-${formVersion}`} entry={selected} busy={busy} save={save} remove={remove} />
        {showFeedback && <ActivityFeedback busy={busy} feedback={activity.feedback} />}
      </CardContent>
    </Card>
  );
}

export default function CalendarClient({
  initialData, initialRange, publicView = false, memberView=false, canEdit = false, sourceLinks = {},
}: {
  initialData: ActivitySnapshot;
  initialRange: { from: string; to: string };
  publicView?: boolean;
  memberView?:boolean;
  canEdit?: boolean;
  sourceLinks?: CalendarSourceLinks;
}) {
  const activity = useActivityData(initialData, publicView ? "public" : memberView?"member":undefined, initialRange);
  const [from, setFrom] = useQueryState("from",initialRange.from);
  const [to, setTo] = useQueryState("to",initialRange.to);
  const [search,setSearch]=useQueryState("q");
  const [category,setCategory]=useQueryState("category");
  const [sourceValue,setSource]=useQueryState("source");
  const source=sourceValue as ActivityCalendarItem["source"]|"";
  const [monthValue,setMonth]=useQueryState("month",initialRange.from.slice(0,7));
  const month=validMonth(monthValue)?monthValue:initialRange.from.slice(0,7);
  const [dayValue,setDay]=useQueryState("day",initialRange.from);
  const selectedDay=monthDays(month).days.includes(dayValue)?dayValue:monthRange(month).from;
  const [view,setView]=useQueryState("view","month");
  const [editingId, setEditingId] = useState("");
  const [editorFeedback, setEditorFeedback] = useState(false);
  const { data, busy, feedback, refresh, showError } = activity;
  const refreshRef=useRef(refresh);
  const requestedRange=useRef("");
  useEffect(()=>{refreshRef.current=refresh;},[refresh]);
  useEffect(()=>{
    if(busy)return;
    const range=view==="list"?{from,to}:monthRange(month);
    const days=(Date.parse(range.to)-Date.parse(range.from))/86400000;
    if(!Number.isFinite(days)||days<0||days>=366)return;
    const key=JSON.stringify(range);
    if(requestedRange.current===key)return;
    requestedRange.current=key;
    void refreshRef.current(range);
  },[month,view,from,to,busy]);
  const showEditor = !publicView && canEdit;
  const agenda = publicView ? data.calendar.filter((item) => item.visibility === "public") : data.calendar;
  const visibleCategories = [...new Set([...agenda.map((item) => item.category), category])]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const visibleSources = [...new Set([...agenda.map((item) => item.source), source])].filter((name) => name !== "");
  const searchTerm = searchable(search.trim());
  const filtered = agenda.filter((item) =>
    (!category || category === item.category) && (!source || source === item.source) &&
    (!searchTerm || searchable(`${item.title} ${item.details}`).includes(searchTerm)),
  ).sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));

  const displayItems=view==="list"?filtered:itemsOnDay(filtered,selectedDay);

  async function filterRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEditorFeedback(false);
    const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
    if (!Number.isFinite(days) || days < 0 || days >= 366) {
      showError("Escolha um período válido de até 366 dias.");
      return;
    }
    setView("list");
    await refresh({ from, to });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border bg-card p-1" aria-label="Visualização da agenda"><Button variant={view!=="list"?"secondary":"ghost"} aria-pressed={view!=="list"} onClick={()=>setView("month")}>Calendário</Button><Button variant={view==="list"?"secondary":"ghost"} aria-pressed={view==="list"} onClick={()=>{setView("list");void refresh({from,to});}}>Lista</Button></div>
        <p className="text-sm text-muted-foreground">{filtered.length} compromisso(s) no período</p>
      </div>
      <details className="rounded-xl border bg-card p-4"><summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Buscar e filtrar{search||category||source?' · filtros ativos':''}</summary>
        <div className="space-y-4 pt-3">
          <form onSubmit={filterRange} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <ActivityInput label="Data inicial" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required />
            <ActivityInput label="Data final" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} required />
            <Button type="submit" variant="outline" disabled={busy}>Aplicar período</Button>
          </form>
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <ActivityInput label="Buscar compromissos" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Título ou descrição" />
            <ActivityField label="Categoria">
              <ActivitySelect value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">Todas as categorias</option>
                {visibleCategories.map((name) => <option key={name}>{name}</option>)}
              </ActivitySelect>
            </ActivityField>
            <ActivityField label="Origem">
              <ActivitySelect value={source} onChange={(event) => setSource(event.target.value as ActivityCalendarItem["source"] | "")}>
                <option value="">Todas as origens</option>
                {visibleSources.map((name) => <option key={name} value={name}>{sources[name]}</option>)}
              </ActivitySelect>
            </ActivityField>
          </div>
          {(search||category||source)&&<Button variant="ghost" onClick={()=>{setSearch("");setCategory("");setSource("");}}>Limpar filtros</Button>}
        </div>
      </details>
      {!editorFeedback && (busy||feedback?.error) && <ActivityFeedback busy={busy} feedback={feedback} />}
      {feedback?.error&&<Button variant="outline" disabled={busy} onClick={()=>void refresh(view==="list"?{from,to}:monthRange(month))}>Tentar novamente</Button>}
      <div className={view!=="list"?"grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]":"grid gap-6"}>
        {view!=="list"&&<div className="-mx-4 min-w-0 sm:mx-0"><CalendarMonth month={month} selected={selectedDay} today={initialRange.from} items={filtered} busy={busy} onSelect={setDay} onMonth={setMonth}/></div>}
        <div className="min-w-0 space-y-6">
        <Card className="border-border/70">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div className="space-y-2">
              <CardTitle className="text-xl">{view==="list"?"Agenda do período":calendarDateLabel(selectedDay)}</CardTitle>
              <CardDescription>{displayItems.length} {displayItems.length === 1 ? "compromisso" : "compromissos"}</CardDescription>
            </div>
            <CalendarDays aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
          </CardHeader>
          <CardContent>
            {displayItems.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
                {view!=="list"?"Nenhum encontro neste dia. Selecione outra data no calendário.":agenda.length ? "Nenhum compromisso corresponde aos filtros." : "Nenhum compromisso neste período."}
              </div>
            ) : (
              <PaginatedList items={displayItems} label="Agenda" resetKey={JSON.stringify([search, category, source, from, to])}>{(pageItems) => (
                <ul className="grid gap-3">
                  {pageItems.map((item) => {
                    const sourceHref = publicView ? (item.source==="event"?`/loja?event=${encodeURIComponent(item.sourceId)}#tickets-title`:undefined) : (()=>{
 if(item.source==="event")return data.events.find(event=>event.id===item.sourceId)?.canManage&&sourceLinks.event?.includes("/gestao")?`/portal/eventos/gestao?event=${encodeURIComponent(item.sourceId)}`:`/portal/eventos?event=${encodeURIComponent(item.sourceId)}`;
 if(item.source==="ebd"){const lesson=data.lessons.find(row=>row.id===item.sourceId);return lesson?(sourceLinks.ebd?.includes("/gestao")?`/portal/ebd/${encodeURIComponent(lesson.classId)}?section=lessons&lesson=${encodeURIComponent(lesson.id)}`:`/portal/ebd/${encodeURIComponent(lesson.classId)}`):"/portal/ebd";}
 if(item.source==="serving"){const assignment=data.assignments.find(row=>row.id===item.sourceId);return assignment&&data.ministries.find(m=>m.id===assignment.ministryId)?.canManageSchedule?`/portal/ministerios/gestao/${encodeURIComponent(assignment.ministryId)}?assignment=${encodeURIComponent(item.sourceId)}`:`/portal/escalas?assignment=${encodeURIComponent(item.sourceId)}`;}
 return sourceLinks[item.source];})();
                    const canEditItem = showEditor && item.source === "manual" && data.manualEntries.some((entry) => entry.id === item.sourceId);
                    return (
                      <li key={item.id} className="space-y-2 rounded-2xl border border-border/70 bg-background p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h4 className="font-semibold">{item.title}</h4>
                          <StatusBadge label={item.category} tone="info" />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          <time dateTime={item.startAt}>{item.source === "birthday" ? calendarDay.format(new Date(item.startAt)) : formatActivityDate(item.startAt)}</time>
                          {item.source !== "birthday" && <> até <time dateTime={item.endAt}>{formatActivityDate(item.endAt)}</time></>}
                        </p>
                        {item.details && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{item.details}</p>}
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge label={sources[item.source]} />
                          {!publicView && <StatusBadge label={visibility[item.visibility]} />}
                          {canEditItem && (
                            <Button asChild variant="ghost" size="sm">
                              <a href="#manual-calendar-editor" onClick={() => setEditingId(item.sourceId)}>Editar compromisso</a>
                            </Button>
                          )}
                          {sourceHref && (
                            <Button asChild variant="ghost" size="sm"><Link href={sourceHref}>{item.source==="event"?"Ver evento":item.source==="ebd"?"Ver turma":"Ver detalhes"}</Link></Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}</PaginatedList>
            )}
          </CardContent>
        </Card>
        {showEditor && (
          <ManualCalendarEditor activity={activity} selectedId={editingId} select={setEditingId} actionStarted={() => setEditorFeedback(true)} showFeedback={editorFeedback} />
        )}
        </div>
      </div>
    </div>
  );
}
