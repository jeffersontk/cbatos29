import Link from 'next/link';
import {ArrowRight,BookOpen,CalendarDays,UsersRound} from 'lucide-react';
import type {ActivitySnapshot} from '@/lib/activities/types';
import {formatActivityDate} from '@/lib/activities/dates';

export default function MemberOverview({data,cellName,cellSchedule}:{data:ActivitySnapshot;cellName?:string;cellSchedule?:string}){
 const upcoming=data.calendar.filter(item=>Date.parse(item.endAt)>(data.generatedAt??0)).sort((a,b)=>Date.parse(a.startAt)-Date.parse(b.startAt)).slice(0,3);
 const classIds=new Set(data.enrollments.filter(item=>item.status==='active').map(item=>item.classId));
 const classes=data.classes.filter(item=>classIds.has(item.id)&&!item.archived);
 return <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
  <section aria-labelledby="next-meetings" className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6">
   <div className="mb-5 flex items-center gap-2"><CalendarDays className="size-5 text-primary" aria-hidden="true"/><h2 id="next-meetings" className="text-lg font-semibold">Próximos encontros</h2></div>
   {upcoming.length?<ul className="divide-y">{upcoming.map(item=><li key={item.id} className="py-3 first:pt-0"><p className="break-words font-medium">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{formatActivityDate(item.startAt)}</p></li>)}</ul>:<div className="space-y-2 py-2"><p className="font-medium">Sua agenda está livre por aqui.</p><p className="max-w-md text-sm leading-relaxed text-muted-foreground">Veja os próximos eventos e encontre um encontro para participar.</p><Link href="/portal/eventos" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">Explorar eventos<ArrowRight className="size-4" aria-hidden="true"/></Link></div>}
   <Link href="/portal/agenda" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">Abrir minha agenda<ArrowRight className="size-4" aria-hidden="true"/></Link>
  </section>
  <section aria-labelledby="my-community" className="min-w-0 space-y-2"><h2 id="my-community" className="px-1 text-lg font-semibold">Sua participação</h2>
   <Link href="/portal/celulas" className="group flex min-h-24 items-start gap-3 rounded-xl border bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><UsersRound className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 flex-1"><span className="block text-sm text-muted-foreground">Célula</span><span className="mt-1 block break-words font-medium group-hover:text-primary">{cellName??'Encontre sua célula'}</span><span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{cellSchedule??'Conheça os grupos e solicite sua participação.'}</span></span><ArrowRight className="mt-1 size-4 shrink-0" aria-hidden="true"/></Link>
   <Link href={classes.length===1?'/portal/ebd/'+classes[0].id:'/portal/ebd'} className="group flex min-h-24 items-start gap-3 rounded-xl border bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><BookOpen className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 flex-1"><span className="block text-sm text-muted-foreground">EBD</span><span className="mt-1 block break-words font-medium group-hover:text-primary">{classes.length?classes.map(item=>item.name).join(', '):'Vamos estudar juntos?'}</span><span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{classes.length?'Acompanhe suas aulas e encontros.':'Conheça as turmas e escolha onde participar.'}</span></span><ArrowRight className="mt-1 size-4 shrink-0" aria-hidden="true"/></Link>
  </section>
 </div>;
}
