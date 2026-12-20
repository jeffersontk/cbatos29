"use client";
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useQueryState} from '@/hooks/useQueryState';
import {useEbdUpdates} from '@/hooks/useEbdUpdates';
import {useActivityData,ActivityFeedback,ActivityInput} from '@/components/activities/ActivityControls';
import {Button} from '@/components/ui/button';
import PaginatedList from '@/components/common/PaginatedList';
import type {ActivitySnapshot} from '@/lib/activities/types';
import type {AppSession} from '@/lib/auth/session';
import MemberClass from './MemberEbdClass';
import EbdNextLesson from './EbdNextLesson';

export default function EbdHome({initialData,session}:{initialData:ActivitySnapshot;session:AppSession}) {
  const staff=session.roles.some(role=>role==='admin'||role==='ebd_teacher');
  const manager=useActivityData(initialData,staff?undefined:'member');
  useEbdUpdates(manager.refresh);
  const [query,setQuery]=useQueryState('q');
  const [now,setNow]=useState(initialData.generatedAt??0);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
  const joined=new Set(manager.data.enrollments.filter(row=>row.memberId===session.memberId&&row.status==='active').map(row=>row.classId));
  const mine=manager.data.classes.filter(row=>!row.archived&&(joined.has(row.id)||row.canManage));
  const ownIds=new Set(mine.map(row=>row.id));
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const available=manager.data.classes.filter(row=>!row.archived&&!ownIds.has(row.id)&&normalize(`${row.name} ${row.teacherNames?.join(' ')??row.teacherName} ${row.room}`).includes(normalize(query)));
  return <div className="min-w-0 space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold sm:text-3xl">Sua EBD</h1><p className="mt-2 text-sm text-muted-foreground">Aprenda, participe e prepare seu próximo encontro.</p></div>{staff&&<Button asChild variant="outline"><Link href="/portal/ebd/gestao">{session.roles.includes('admin')?'Organizar turmas':'Minhas turmas de ensino'}</Link></Button>}</header>
    <EbdNextLesson data={manager.data} classIds={ownIds} now={now}/>
    <ActivityFeedback busy={manager.busy} feedback={manager.feedback}/>
    {mine.length>0&&<section className="space-y-3" aria-label="Minhas turmas"><h2 className="text-xl font-semibold">Minhas turmas</h2><div className="grid items-start gap-4 md:grid-cols-2">{mine.map(group=>group.canManage?<article key={group.id} className="space-y-3 rounded-xl border bg-card p-4"><p className="text-xs font-medium text-primary">Você faz parte da equipe de professores</p><h3 className="text-lg font-semibold">{group.name}</h3><p className="text-sm text-muted-foreground">{group.room} · {group.enrolled} alunos</p><Button asChild><Link href={`/portal/ebd/${group.id}`}>Abrir turma</Link></Button></article>:<MemberClass key={group.id} item={group} manager={manager} now={now} viewerId={session.memberId}/>)}</div></section>}
    <details open={mine.length===0||Boolean(query)} className="rounded-2xl border bg-card p-4 sm:p-5"><summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">{mine.length?'Conhecer outras turmas':'Encontre sua turma'}</summary><section className="mt-4 space-y-4" aria-label="Explorar turmas"><ActivityInput label="Buscar turma, professor ou sala" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Nome da turma ou professor…"/>{available.length?<PaginatedList items={available} label="Turmas disponíveis" resetKey={query}>{rows=><div className="grid items-start gap-4 md:grid-cols-2">{rows.map(group=><MemberClass key={group.id} item={group} manager={manager} now={now} viewerId={session.memberId}/>)}</div>}</PaginatedList>:<p className="text-sm text-muted-foreground">{query?'Nenhuma turma corresponde à busca.':'Não há outras turmas disponíveis no momento.'}</p>}</section></details>
  </div>;
}
