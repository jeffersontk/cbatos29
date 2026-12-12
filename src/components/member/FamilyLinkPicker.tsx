"use client";
import {useId,useState,type FormEvent} from 'react';
import {Search,UserRound} from 'lucide-react';
import TrackedForm,{confirmDraftDiscard} from '@/components/common/TrackedForm';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {familyRelationships,type FamilyCandidate,type FamilyRelationship} from '@/lib/community/family-links';

export default function FamilyLinkPicker({memberId,busy,onRequest,onClose}:{memberId:string;busy:boolean;onRequest:(relativeId:string,relationship:FamilyRelationship)=>Promise<boolean>;onClose:()=>void}){
 const id=useId();
 const [query,setQuery]=useState('');const [candidates,setCandidates]=useState<FamilyCandidate[]>([]);
 const [selected,setSelected]=useState<FamilyCandidate|null>(null);const [searching,setSearching]=useState(false);
 const [searched,setSearched]=useState(false);const [error,setError]=useState('');
 async function search(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(searching||query.trim().length<3)return;
  setSearching(true);setError('');setSearched(false);setCandidates([]);
  try{
   const response=await fetch('/api/family/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:query.trim(),memberId}),signal:AbortSignal.timeout(10000)});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível buscar os cadastros.');
   setCandidates(result.data.candidates);setSearched(true);
  }catch(failure){setError(failure instanceof Error&&!['AbortError','TimeoutError'].includes(failure.name)?failure.message:'Não foi possível concluir a busca. Tente novamente.');}
  finally{setSearching(false);}
 }
 async function request(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!selected||busy)return;const form=event.currentTarget;
  const relationship=new FormData(form).get('relationship') as FamilyRelationship;
  if(await onRequest(selected.id,relationship)){form.dispatchEvent(new Event('draft-saved'));onClose();}
 }
 return <div data-family-link-picker className="space-y-4 rounded-xl border bg-background p-4">
  <div className="space-y-1"><h3 className="text-base font-semibold">Vincular cadastro existente</h3><p className="text-sm leading-relaxed text-muted-foreground">Busque seu familiar pelo nome. A pessoa precisa confirmar a solicitação no próprio portal.</p></div>
  {!selected?<>
   <form onSubmit={search} className="space-y-3"><label htmlFor={id+'-search'} className="block space-y-2 text-sm font-medium"><span>Nome da pessoa</span><Input id={id+'-search'} type="search" value={query} disabled={searching||busy} maxLength={120} autoComplete="off" placeholder="Digite pelo menos 3 caracteres" onChange={event=>{setQuery(event.target.value);setCandidates([]);setSearched(false);setError('');}}/></label>
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={searching||busy||query.trim().length<3}><Search aria-hidden="true" className="size-4"/>{searching?'Buscando…':'Buscar pessoa'}</Button><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button></div>
   </form>
   <div aria-live="polite" className="space-y-3">{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{searched&&!candidates.length&&<p className="text-sm text-muted-foreground">Nenhum cadastro disponível com esse nome. Tente o nome completo ou confira se já há uma solicitação.</p>}
    {candidates.length>0&&<><p className="text-sm text-muted-foreground">Selecione o cadastro. Em caso de nomes iguais, confirme o código com seu familiar.</p><ul className="space-y-2">{candidates.map(person=><li key={person.id}><button type="button" onClick={()=>setSelected(person)} className="flex min-h-14 w-full items-center gap-3 rounded-lg border p-3 text-left hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><UserRound aria-hidden="true" className="size-5 shrink-0 text-primary"/><span className="min-w-0"><span className="block break-words font-medium">{person.name}</span><span className="block text-xs text-muted-foreground">Código {person.id.slice(-6).toUpperCase()}</span></span></button></li>)}</ul>{candidates.length===10&&<p className="text-sm text-muted-foreground">Mostrando até 10 pessoas. Use o nome completo para refinar.</p>}</>}
   </div>
  </>:<TrackedForm onSubmit={request} className="space-y-4">
   <input type="hidden" name="relativeId" value={selected.id}/><div className="rounded-lg bg-muted p-3"><p className="break-words font-medium">{selected.name}</p><p className="mt-1 text-xs text-muted-foreground">Código {selected.id.slice(-6).toUpperCase()}</p></div>
   <label className="block space-y-2 text-sm font-medium" htmlFor={id+'-relationship'}><span>Essa pessoa é seu/sua</span><select id={id+'-relationship'} name="relationship" required defaultValue="" disabled={busy} className="min-h-11 w-full rounded-lg border bg-background px-3"><option value="" disabled>Selecione o parentesco</option>{familyRelationships.map(value=><option key={value}>{value}</option>)}</select></label>
   <p className="text-sm leading-relaxed text-muted-foreground">O vínculo não muda a célula de ninguém e não libera acesso a informações privadas.</p>
   <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy?'Enviando…':'Enviar solicitação'}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>{if(confirmDraftDiscard('[data-family-link-picker]'))setSelected(null);}}>Trocar pessoa</Button><Button type="button" variant="ghost" disabled={busy} onClick={()=>{if(confirmDraftDiscard('[data-family-link-picker]'))onClose();}}>Cancelar</Button></div>
  </TrackedForm>}
 </div>;
}
