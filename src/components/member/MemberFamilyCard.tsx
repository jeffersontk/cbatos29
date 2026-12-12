"use client";
import {useState} from 'react';
import {confirmDraftDiscard} from '@/components/common/TrackedForm';
import StatusBadge from '@/components/dashboard/StatusBadge';
import {Button} from '@/components/ui/button';
import {Card,CardContent,CardDescription,CardHeader,CardTitle} from '@/components/ui/card';
import type {CommunityFamily} from '@/lib/community/types';
import type {CommunityFamilyLink} from '@/lib/community/family-links';
import {MemberPortalFeedback,type PortalFeedback} from './MemberPortalFeedback';
import FamilyDependentForm from './FamilyDependentForm';
import FamilyLinkPicker from './FamilyLinkPicker';
import FamilyLinksList,{type FamilyLinkRunner} from './FamilyLinksList';

export default function MemberFamilyCard({family,links=[],memberId,cellName,busy,saving,feedback,save,remove,runLink,refresh}:{family:CommunityFamily[];links?:CommunityFamilyLink[];memberId:string;cellName?:string;busy:boolean;saving:boolean;feedback?:PortalFeedback;save:(family:Partial<CommunityFamily>)=>Promise<boolean>;remove:(id:string)=>Promise<boolean>;runLink?:FamilyLinkRunner;refresh?:()=>void}){
 const [mode,setMode]=useState<'dependent'|'link'|null>(null);const [editingId,setEditingId]=useState<string>();
 const editing=family.find(person=>person.id===editingId);
 function open(next:'dependent'|'link',id?:string){if(confirmDraftDiscard('[data-family-card]')){setEditingId(id);setMode(next);}}
 async function removePerson(person:CommunityFamily){if(window.confirm(`Remover ${person.name} da sua lista de familiares?`)){if(await remove(person.id)){if(editingId===person.id){setEditingId(undefined);setMode(null);}}}}
 return <Card id="minha-familia" data-family-card className="scroll-mt-24 border-border/70">
  <CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-xl">Minha família</CardTitle>{refresh&&<Button type="button" variant="ghost" disabled={busy} onClick={refresh}>Atualizar solicitações</Button>}</div><CardDescription>Adicione familiares sem conta ou vincule uma pessoa que já tem cadastro.</CardDescription><p className="text-xs text-muted-foreground">Código do seu cadastro: <span className="select-all font-medium">{memberId.slice(-6).toUpperCase()}</span></p></CardHeader>
  <CardContent className="space-y-5">
   <MemberPortalFeedback feedback={feedback}/>
   {runLink&&<FamilyLinksList links={links} memberId={memberId} busy={busy} run={runLink}/>}
   {family.length>0&&<section className="space-y-3" aria-label="Familiares sem conta"><h3 className="font-semibold">Familiares sem conta</h3><ul className="space-y-3">{family.map(person=><li key={person.id} className="space-y-3 rounded-xl border bg-background p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-medium">{person.name}</p><p className="text-sm text-muted-foreground">{person.relationship}</p></div>{person.linkedToCell&&cellName&&<StatusBadge label="Na célula" tone="info"/>}</div>{person.birthday&&<p className="text-sm text-muted-foreground">Aniversário em {person.birthday}</p>}<div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy} aria-label={`Editar ${person.name}`} onClick={()=>open('dependent',person.id)}>Editar</Button><Button type="button" variant="ghost" disabled={busy} aria-label={`Remover ${person.name}`} onClick={()=>void removePerson(person)}>Remover</Button></div></li>)}</ul></section>}
   {!family.length&&!links.some(link=>link.status==='accepted'||link.status==='pending')&&<p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Nenhum familiar cadastrado. Para crianças sem conta, use Adicionar familiar.</p>}
   {!mode&&<div className="grid gap-3 sm:grid-cols-2"><Button type="button" variant="outline" disabled={busy} onClick={()=>open('dependent')}>Adicionar familiar</Button><Button type="button" disabled={busy} onClick={()=>open('link')}>Vincular cadastro existente</Button></div>}
   {mode==='dependent'&&<FamilyDependentForm key={editingId??'new'} memberId={memberId} person={editing} cellName={cellName} busy={busy} saving={saving} save={save} onClose={()=>{setMode(null);setEditingId(undefined);}}/>}
   {mode==='link'&&runLink&&<FamilyLinkPicker key={memberId} memberId={memberId} busy={busy} onRequest={(relativeId,relationship)=>runLink('family.link.request',{memberId,relativeId,relationship})} onClose={()=>setMode(null)}/>}
   {mode==='link'&&!runLink&&<p role="status" className="text-sm text-muted-foreground">Atualize a página para vincular um cadastro.</p>}
  </CardContent>
 </Card>;
}
