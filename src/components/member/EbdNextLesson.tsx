import Link from 'next/link';
import {BookOpen,ArrowRight,MapPin} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {formatActivityDate} from '@/lib/activities/dates';
import type {ActivitySnapshot} from '@/lib/activities/types';

export default function EbdNextLesson({data,classIds,now}:{data:ActivitySnapshot;classIds:Set<string>;now:number}) {
  const lesson=data.lessons.filter(row=>classIds.has(row.classId)&&!row.cancelled&&Date.parse(row.endAt)>=now).sort((a,b)=>a.startAt.localeCompare(b.startAt))[0];
  if(!lesson)return null;
  const group=data.classes.find(row=>row.id===lesson.classId);
  if(!group||group.archived)return null;
  const live=Date.parse(lesson.startAt)<=now;
  return <section aria-label="Próxima aula da EBD" className="space-y-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-6">
    <div className="flex items-center gap-2 text-sm font-medium text-primary"><BookOpen className="size-5" aria-hidden="true"/>{live?'Sua aula está acontecendo':'Sua próxima aula'}</div>
    <div className="space-y-2"><h2 className="break-words text-2xl font-semibold">{lesson.title}</h2><p className="text-sm font-medium">{group.name}</p><p className="text-sm text-muted-foreground">{formatActivityDate(lesson.startAt)}</p>{group.room&&<p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="size-4" aria-hidden="true"/>{group.room}</p>}</div>
    <div className="flex flex-wrap gap-2"><Button asChild><Link href={`/portal/ebd/${group.id}?section=lessons&lesson=${lesson.id}`}>{group.canManage?'Aulas e chamada':'Abrir aula'}<ArrowRight className="size-4" aria-hidden="true"/></Link></Button><Button asChild variant="outline"><Link href={`/portal/ebd/${group.id}?section=materials`}>Materiais da turma</Link></Button></div>
  </section>;
}
