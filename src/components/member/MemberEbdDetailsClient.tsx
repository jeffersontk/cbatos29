"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useQueryState} from "@/hooks/useQueryState";
import {useEbdUpdates} from "@/hooks/useEbdUpdates";
import {useActivityData,ActivityFeedback} from "@/components/activities/ActivityControls";
import {Tabs,TabsList,TabsTrigger,TabsContent} from "@/components/ui/tabs";
import type {ActivitySnapshot} from "@/lib/activities/types";
import {EbdClassWorkspace} from "@/components/activities/EbdManagementClient";
import MemberClass from "./MemberEbdClass";
import EbdMaterials from "./EbdMaterials";
import EbdNextLesson from "./EbdNextLesson";

export default function MemberEbdDetailsClient({initialData,classId,memberId,staff=false,isAdmin=false}:{initialData:ActivitySnapshot;classId:string;memberId?:string;staff?:boolean;isAdmin?:boolean}) {
  const activity=useActivityData(initialData,staff?undefined:"member");
  useEbdUpdates(activity.refresh);
  const [uploading,setUploading]=useState(false);
  const manager={...activity,busy:activity.busy||uploading};
  const [now,setNow]=useState(initialData.generatedAt??0);
  const [section,setSection]=useQueryState('section','lessons');
  const [lesson]=useQueryState('lesson');
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
  const item=manager.data.classes.find(row=>row.id===classId);
  if(!item)return <p>Esta turma não está mais disponível para você.</p>;
  if(item.canManage)return <EbdClassWorkspace manager={manager} record={item} isAdmin={isAdmin} onUploading={setUploading}/>;
  const enrolled=manager.data.enrollments.some(row=>row.classId===classId&&row.status==='active'&&(!memberId||row.memberId===memberId));
  return <div className="min-w-0 space-y-5"><Link href="/portal/ebd" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Minhas turmas</Link><h1 className="break-words text-2xl font-semibold sm:text-3xl">{item.name}</h1>
    <ActivityFeedback busy={manager.busy} feedback={manager.feedback}/>
    {enrolled&&!item.archived&&<EbdNextLesson data={manager.data} classIds={new Set([classId])} now={now}/>}
    <Tabs value={section==='materials'?'materials':'lessons'} onValueChange={setSection} className="space-y-4"><TabsList className="min-h-12"><TabsTrigger className="min-h-11" value="lessons">Aulas e presença</TabsTrigger><TabsTrigger className="min-h-11" value="materials">Materiais</TabsTrigger></TabsList>
      <TabsContent value="lessons"><MemberClass item={item} manager={manager} now={now} details viewerId={memberId} focusLessonId={lesson}/></TabsContent>
      <TabsContent value="materials">{enrolled?<EbdMaterials data={manager.data} classId={classId}/>:<p className="text-sm text-muted-foreground">Matricule-se nesta turma para acessar os materiais.</p>}</TabsContent>
    </Tabs>
  </div>;
}
