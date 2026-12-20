"use client";
import {useQueryState} from '@/hooks/useQueryState';
import {ActivityInput,ActivitySelect,ActivityField} from '@/components/activities/ActivityControls';
import {Button} from '@/components/ui/button';
import PaginatedList from '@/components/common/PaginatedList';
import {Download,FileText,ExternalLink} from 'lucide-react';
import type {ActivitySnapshot,EbdMaterial} from '@/lib/activities/types';

export default function EbdMaterials({data,classId,busy=false,onDelete}:{data:ActivitySnapshot;classId:string;busy?:boolean;onDelete?:(file:EbdMaterial)=>void}) {
  const [query,setQuery]=useQueryState('materialSearch');
  const [lessonId,setLesson]=useQueryState('materialLesson');
  const lessons=data.lessons.filter(row=>row.classId===classId).sort((a,b)=>b.startAt.localeCompare(a.startAt));
  const next=[...lessons].filter(row=>!row.cancelled&&Date.parse(row.endAt)>=(data.generatedAt??0)).sort((a,b)=>a.startAt.localeCompare(b.startAt))[0];
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const files=data.materials.filter(file=>file.classId===classId&&(!lessonId||(lessonId==='general'?!file.lessonId:file.lessonId===lessonId))&&normalize(`${file.name} ${file.description??''}`).includes(normalize(query))).sort((a,b)=>Number(b.lessonId===next?.id)-Number(a.lessonId===next?.id)||b.createdAt.localeCompare(a.createdAt));
  return <section className="space-y-4" aria-label="Biblioteca da turma">
    <div className="grid gap-3 sm:grid-cols-2"><ActivityInput label="Buscar material" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Nome ou descrição…"/><ActivityField label="Organizar por aula"><ActivitySelect value={lessonId} onChange={event=>setLesson(event.target.value)}><option value="">Todos os materiais</option><option value="general">Biblioteca geral</option>{lessons.map(lesson=><option key={lesson.id} value={lesson.id}>{lesson.title}{lesson.cancelled?' · Cancelada':''}</option>)}</ActivitySelect></ActivityField></div>
    {!files.length&&<p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{query||lessonId?'Nenhum material corresponde aos filtros.':'O professor ainda não publicou materiais para esta turma.'}</p>}
    <PaginatedList items={files} label="Biblioteca" resetKey={`${classId}:${query}:${lessonId}`}>{rows=><ul className="space-y-3">{rows.map(file=><li key={file.id} className="space-y-3 rounded-xl border bg-card p-4"><div className="flex gap-3"><FileText className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true"/><div className="min-w-0"><p className="text-xs font-medium text-primary">{file.lessonId===next?.id?'Próxima aula':file.lessonId?lessons.find(row=>row.id===file.lessonId)?.title??'Material de aula':'Biblioteca geral'}</p><h3 className="mt-1 break-words font-semibold">{file.name}</h3>{file.description&&<p className="mt-1 break-words text-sm text-muted-foreground">{file.description}</p>}<p className="mt-1 text-xs text-muted-foreground">{file.mime.split('/')[1].toUpperCase()} · {Math.max(1,Math.ceil(file.bytes/1024))} KB</p></div></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href={`/api/activities/materials/${encodeURIComponent(file.id)}?preview=1`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${file.name} em nova aba`}><ExternalLink className="size-4" aria-hidden="true"/>Abrir</a></Button><Button asChild variant="ghost"><a href={`/api/activities/materials/${encodeURIComponent(file.id)}`} download><Download className="size-4" aria-hidden="true"/>Baixar</a></Button>{onDelete&&<Button variant="ghost" disabled={busy} className="text-destructive" onClick={()=>{if(window.confirm(`Excluir o arquivo ${file.name}?`))onDelete(file);}}>Excluir</Button>}</div></li>)}</ul>}</PaginatedList>
  </section>;
}
