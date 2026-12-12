"use client";
import {useEffect,useRef,type FormEvent} from 'react';
import TrackedForm,{confirmDraftDiscard} from '@/components/common/TrackedForm';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import type {CommunityFamily} from '@/lib/community/types';

export default function FamilyDependentForm({memberId,cellName,person,busy,saving,save,onClose}:{memberId:string;cellName?:string;person?:CommunityFamily;busy:boolean;saving:boolean;save:(family:Partial<CommunityFamily>)=>Promise<boolean>;onClose:()=>void}){
 const name=useRef<HTMLInputElement>(null);
 useEffect(()=>{name.current?.focus();},[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const form=event.currentTarget;const data=new FormData(form);
  if(await save({id:person?.id,memberId,name:String(data.get('name')??'').trim(),relationship:String(data.get('relationship')??'').trim(),birthday:String(data.get('birthday')??'').trim(),linkedToCell:Boolean(cellName&&data.get('linkedToCell'))})){
   form.dispatchEvent(new Event('draft-saved'));onClose();
  }
 }
 return <TrackedForm data-family-dependent-form key={person?.id??'new'} onSubmit={submit} className="space-y-4 rounded-xl border bg-background p-4">
  <fieldset disabled={busy} className="space-y-4"><legend className="text-base font-semibold">{person?'Editar familiar':'Familiar sem conta'}</legend>
   <p className="text-sm leading-relaxed text-muted-foreground">Para crianças e familiares sem acesso à plataforma. Não é necessário informar telefone ou e-mail.</p>
   <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="family-name">Nome completo</Label><Input id="family-name" name="name" ref={name} defaultValue={person?.name} autoComplete="off" required maxLength={250}/></div>
    <div className="space-y-2"><Label htmlFor="family-relationship">Parentesco</Label><Input id="family-relationship" name="relationship" defaultValue={person?.relationship} placeholder="Ex. Filho, mãe ou cônjuge" required maxLength={250}/></div>
    <div className="space-y-2"><Label htmlFor="family-birthday">Aniversário (opcional)</Label><Input id="family-birthday" name="birthday" defaultValue={person?.birthday} placeholder="Ex. 12 de abril" maxLength={250}/></div>
   </div>
   <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="linkedToCell" className="size-4 shrink-0 accent-primary" disabled={!cellName} defaultChecked={Boolean(cellName&&person?.linkedToCell)}/>Incluir em {cellName??'minha célula'}</label>
   <p className="text-sm text-muted-foreground">{cellName?'Se incluído, este familiar ocupa uma vaga na sua célula.':'O vínculo com a célula pode ser feito após você participar de uma.'}</p>
   <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{saving?'Salvando…':person?'Salvar familiar':'Adicionar familiar'}</Button><Button type="button" variant="outline" onClick={()=>{if(confirmDraftDiscard('[data-family-dependent-form]'))onClose();}}>Cancelar</Button></div>
  </fieldset>
 </TrackedForm>;
}
