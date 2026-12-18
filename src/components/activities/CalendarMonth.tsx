"use client";

import {ChevronLeft,ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {itemsOnDay,monthDays,shiftMonth,validMonth} from '@/lib/activities/calendar-view';
import type {ActivityCalendarItem} from '@/lib/activities/types';
import {cn} from '@/lib/utils';

export const calendarDateLabel=(day:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'full',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));

export default function CalendarMonth({month,selected,today,items,busy,onMonth,onSelect}:{month:string;selected:string;today:string;items:ActivityCalendarItem[];busy:boolean;onMonth:(month:string)=>void;onSelect:(day:string)=>void}) {
  const {offset,days}=monthDays(month);
  const title=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
  return <section aria-label="Calendário mensal" className="min-w-0 overflow-hidden border-y bg-card sm:rounded-2xl sm:border">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-4 sm:px-5">
      <h2 aria-live="polite" className="text-lg font-semibold first-letter:uppercase sm:text-2xl">{title}</h2>
      <div className="flex items-center gap-1">
        <Button variant="outline" disabled={busy} onClick={()=>{onSelect(today);onMonth(today.slice(0,7));}}>Hoje</Button>
        <Button variant="ghost" size="icon" aria-label="Mês anterior" disabled={busy||!validMonth(shiftMonth(month,-1))} onClick={()=>onMonth(shiftMonth(month,-1))}><ChevronLeft aria-hidden="true"/></Button>
        <Button variant="ghost" size="icon" aria-label="Próximo mês" disabled={busy||!validMonth(shiftMonth(month,1))} onClick={()=>onMonth(shiftMonth(month,1))}><ChevronRight aria-hidden="true"/></Button>
      </div>
    </div>
    <div className="grid grid-cols-7 border-b bg-muted/35 text-center text-xs font-medium text-muted-foreground">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(day=><span key={day} className="py-3">{day}</span>)}</div>
    <div className="grid grid-cols-7">{Array.from({length:offset},(_,i)=><div key={'empty'+i} aria-hidden="true" className="border-b bg-muted/15"/>)}
      {days.map(day=>{const events=itemsOnDay(items,day);const chosen=selected===day;return <button type="button" key={day} aria-pressed={chosen} aria-current={day===today?'date':undefined} aria-label={`${calendarDateLabel(day)}${day===today?', hoje':''}, ${events.length} compromisso(s)`} onClick={()=>onSelect(day)}
        className={cn('relative flex min-h-[64px] min-w-0 flex-col items-center gap-1 border-b p-1.5 text-sm transition-colors hover:bg-primary/10 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-[112px] sm:items-stretch sm:p-2',chosen?'bg-primary/10 ring-1 ring-inset ring-primary':'bg-card')}>
        <span className={cn('mx-auto flex size-7 shrink-0 items-center justify-center rounded-full sm:mx-0',day===today?'bg-primary font-bold text-primary-foreground':chosen?'font-bold text-primary':'')}>{Number(day.slice(-2))}</span>
        <span className="flex gap-1 sm:hidden" aria-hidden="true">{events.slice(0,3).map(item=><span key={item.id} className="size-1 rounded-full bg-primary"/>)}</span>
        <span className="hidden min-w-0 space-y-1 text-left sm:block" aria-hidden="true">{events.slice(0,2).map(item=><span key={item.id} className="block truncate rounded bg-primary/10 px-1 text-[11px] leading-5 text-primary">{item.title}</span>)}{events.length>2&&<span className="block text-xs text-muted-foreground">+{events.length-2} encontros</span>}</span>
      </button>;})}
    </div>
    <p className="px-4 py-3 text-xs text-muted-foreground">Selecione um dia para ver os detalhes · Horário de Brasília</p>
  </section>;
}
