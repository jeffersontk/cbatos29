"use client";

import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {BookOpen,CheckCircle2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useActivityData,ActivityFeedback} from '@/components/activities/ActivityControls';
import {isEbdSunday,sundayEbdLessons} from '@/lib/activities/ebd-checkin';
import type {ActivitySnapshot} from '@/lib/activities/types';
import type {AppSession} from '@/lib/auth/session';
import EbdCheckinForm from './EbdCheckinForm';
import {useEbdUpdates} from '@/hooks/useEbdUpdates';

const empty:ActivitySnapshot={people:[],classes:[],enrollments:[],lessons:[],attendance:[],materials:[],ministries:[],interests:[],volunteers:[],assignments:[],events:[],registrations:[],manualEntries:[],calendar:[],birthdayVisible:false};

export function SundayEbdContent({data,session,now,busy,checkin,toggle}:{data:ActivitySnapshot;session:AppSession;now:number;busy:boolean;checkin:(id:string,code:string)=>Promise<boolean>;toggle:(id:string,open:boolean)=>void}) {
  const admin=session.roles.includes('admin'),teacher=session.roles.includes('ebd_teacher');
  const lessons=sundayEbdLessons(data,session.memberId??'',admin,teacher,now);
  if(!lessons.length)return null;
  return <section aria-labelledby="sunday-ebd-title" className="min-w-0 space-y-4 rounded-2xl border-2 border-primary/40 bg-card p-4 sm:p-5">
    <div className="flex items-center gap-3"><BookOpen className="size-6 shrink-0 text-primary" aria-hidden="true"/><div><h2 id="sunday-ebd-title" className="text-xl font-semibold">É hora da EBD</h2><p className="text-sm text-muted-foreground">Sua aula e sua presença, aqui mesmo.</p></div></div>
    <div className="space-y-5">{lessons.map(lesson=>{
      const group=data.classes.find(row=>row.id===lesson.classId)!;
      const manages=admin||(teacher&&(group.teacherIds??[group.teacherId]).includes(session.memberId??''));
      const mark=data.attendance.find(row=>row.lessonId===lesson.id&&row.memberId===session.memberId);
      return <div key={lesson.id} className="min-w-0 space-y-3 border-t pt-4">
        <div><h3 className="break-words font-semibold">{group.name}</h3><p className="break-words text-sm text-muted-foreground">{lesson.title}{group.room?' · '+group.room:''}</p></div>
        {manages?<>
          <div className="flex flex-wrap items-center gap-4"><div><p className="text-sm text-muted-foreground">Código desta aula</p><p className="mt-1 font-mono text-4xl font-bold tracking-[.3em] text-primary">{lesson.checkinCode??'—'}</p></div><p className="text-sm font-medium">{lesson.checkinOpen?'Check-in aberto':'Check-in fechado'}</p></div>
          <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link href={`/portal/ebd/${encodeURIComponent(group.id)}?section=lessons&lesson=${encodeURIComponent(lesson.id)}`}>Acompanhar chamada</Link></Button><Button variant="outline" disabled={busy} onClick={()=>toggle(lesson.id,!lesson.checkinOpen)}>{lesson.checkinOpen?'Fechar check-in':'Abrir check-in'}</Button></div>
        </>:mark?<p role="status" className="flex items-center gap-2 text-sm font-medium">{mark.present&&<CheckCircle2 className="size-5 text-primary" aria-hidden="true"/>}{mark.present?'Presença confirmada nesta aula.':'Sua ausência foi registrada. Fale com o professor para corrigir.'}</p>:lesson.checkinOpen?<EbdCheckinForm lessonId={lesson.id} busy={busy} submit={checkin}/>:<p className="text-sm text-muted-foreground">Aguarde o professor abrir o check-in desta aula.</p>}
      </div>;
    })}</div>
  </section>;
}

export default function SundayEbdHighlight({session}:{session:AppSession}) {
  const manages=session.roles.includes('admin')||session.roles.includes('ebd_teacher');
  const manager=useActivityData(empty,manages?undefined:'member');
  useEbdUpdates(manager.refresh);
  const managerRef=useRef(manager);
  const [now,setNow]=useState(0);
  useEffect(()=>{managerRef.current=manager;},[manager]);
  useEffect(()=>{
    let lastRefresh=0,active=true;
    const tick=()=>{
      if(document.hidden||!active)return;
      const time=Date.now();setNow(time);
      if(isEbdSunday(time)&&time-lastRefresh>=60000){lastRefresh=time;void managerRef.current.refresh();}
    };
    const initial=setTimeout(tick,0),timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    return()=>{active=false;clearTimeout(initial);clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
  },[session.memberId,manages]);
  const visible=sundayEbdLessons(manager.data,session.memberId??'',session.roles.includes('admin'),session.roles.includes('ebd_teacher'),now).length>0;
  if(!visible)return null;
  return <div className="space-y-3"><SundayEbdContent data={manager.data} session={session} now={now} busy={manager.busy} checkin={async(id,code)=>Boolean(await manager.run('lesson.checkin',{lessonId:id,code}))} toggle={async(id,open)=>{if(await manager.run('lesson.save',{lesson:{id,checkinOpen:open}}))window.dispatchEvent(new Event('atos29:ebd-change'));}}/>{manager.feedback&&<ActivityFeedback feedback={manager.feedback}/>}</div>;
}
