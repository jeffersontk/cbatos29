"use client";
import {Button} from '@/components/ui/button';
import StatusBadge from '@/components/dashboard/StatusBadge';
import {reverseFamilyRelationship,type CommunityFamilyLink,type FamilyLinkAction,type FamilyLinkPayload} from '@/lib/community/family-links';

export type FamilyLinkRunner=(action:FamilyLinkAction,payload:FamilyLinkPayload)=>Promise<boolean>;
export default function FamilyLinksList({links,memberId,busy,run,canRespond=true}:{links:CommunityFamilyLink[];memberId:string;busy:boolean;run:FamilyLinkRunner;canRespond?:boolean}){
 const own=links.filter(link=>link.memberId===memberId||link.relativeId===memberId);
 const incoming=own.filter(link=>link.status==='pending'&&link.relativeId===memberId);
 const outgoing=own.filter(link=>link.status==='pending'&&link.memberId===memberId);
 const accepted=own.filter(link=>link.status==='accepted');
 const rejected=own.filter(link=>link.status==='rejected'&&link.memberId===memberId).slice(0,3);
 function remove(link:CommunityFamilyLink){
  const name=link.memberId===memberId?link.relativeName:link.memberName;
  if(window.confirm(link.status==='accepted'?`Desvincular ${name} da família? O cadastro da pessoa será preservado.`:`Cancelar a solicitação para ${name}?`))void run('family.link.remove',{id:link.id});
 }
 return <div className="space-y-4">
  {incoming.length>0&&<section aria-label="Solicitações familiares recebidas" className="space-y-3"><h3 className="font-semibold">Solicitações recebidas</h3>{incoming.map(link=><div key={link.id} className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4"><p className="break-words font-medium">{link.memberName} quer vincular seu cadastro à família.</p><p className="text-sm text-muted-foreground">Parentesco informado: {link.relationship}. Confirmar não compartilha seus dados privados.</p>{canRespond?<div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} aria-label={`Aceitar vínculo de ${link.memberName}`} onClick={()=>void run('family.link.respond',{id:link.id,accept:true})}>Aceitar vínculo</Button><Button type="button" variant="outline" disabled={busy} aria-label={`Recusar vínculo de ${link.memberName}`} onClick={()=>void run('family.link.respond',{id:link.id,accept:false})}>Recusar</Button></div>:<p className="text-sm text-muted-foreground">A confirmação deve ser feita pela própria pessoa no portal.</p>}</div>)}</section>}
  {accepted.length>0&&<section aria-label="Familiares com cadastro vinculado" className="space-y-3"><h3 className="font-semibold">Cadastros vinculados</h3><ul className="space-y-2">{accepted.map(link=><li key={link.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4"><div className="min-w-0 space-y-1"><p className="break-words font-medium">{link.memberId===memberId?link.relativeName:link.memberName}</p><p className="text-sm text-muted-foreground">{link.memberId===memberId?link.relationship:reverseFamilyRelationship(link.relationship)}</p><StatusBadge label="Vínculo confirmado" tone="success"/></div><Button type="button" variant="ghost" disabled={busy} onClick={()=>remove(link)}>Desvincular</Button></li>)}</ul></section>}
  {outgoing.length>0&&<section aria-label="Solicitações familiares enviadas" className="space-y-3"><h3 className="font-semibold">Aguardando confirmação</h3>{outgoing.map(link=><div key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div className="min-w-0"><p className="break-words font-medium">{link.relativeName}</p><p className="mt-1 text-sm text-muted-foreground">{link.relationship} · A pessoa confirma no próprio portal.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>remove(link)}>Cancelar solicitação</Button></div>)}</section>}
  {rejected.length>0&&<div className="space-y-1 text-sm text-muted-foreground">{rejected.map(link=><p key={link.id}>A solicitação para {link.relativeName} não foi confirmada.</p>)}</div>}
 </div>;
}
