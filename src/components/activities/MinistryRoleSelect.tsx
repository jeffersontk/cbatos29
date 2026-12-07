"use client";

import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle } from "@/components/ui/dialog";
import { ActivitySelect } from "./ActivityControls";

export type CreateMinistryRole=(name:string)=>Promise<string|null>;
export default function MinistryRoleSelect({roles,initialValue="",historicalRole,allowFallback=false,createRole,busy=false}:{roles:string[];initialValue?:string;historicalRole?:string;allowFallback?:boolean;createRole?:CreateMinistryRole;busy?:boolean}){
  const [value,setValue]=useState(initialValue||(allowFallback&&!roles.length?"Voluntário":""));
  const [open,setOpen]=useState(false),[name,setName]=useState(""),[error,setError]=useState(""),[saving,setSaving]=useState(false);
  async function create(event:FormEvent<HTMLFormElement>){
    event.preventDefault();event.stopPropagation();
    if(!createRole||saving) return;
    setError("");setSaving(true);
    try{const created=await createRole(name.trim());if(!created){setError("Não foi possível criar a função. Confira a mensagem e tente novamente.");return;}setValue(created);setOpen(false);setName("");}
    catch{setError("Não foi possível criar a função. Tente novamente.");}finally{setSaving(false);}
  }
  return <><ActivitySelect name="role" required value={value} disabled={busy} onChange={event=>{if(event.target.value==="__create_role__"){setName("");setError("");setOpen(true);}else setValue(event.target.value);}}>
    <option value="">Selecione uma função cadastrada</option>
    {historicalRole&&!roles.includes(historicalRole)&&<option value={historicalRole}>{historicalRole} (histórica)</option>}
    {roles.map(role=><option key={role} value={role}>{role}</option>)}
    {allowFallback&&!roles.length&&historicalRole!=="Voluntário"&&<option value="Voluntário">Voluntário</option>}
    {createRole&&<option value="__create_role__">+ Criar nova função…</option>}
  </ActivitySelect>
  <Dialog open={open} onOpenChange={next=>{if(!saving)setOpen(next);}}><DialogContent><DialogHeader><DialogTitle>Criar função no ministério</DialogTitle><DialogDescription>A função será adicionada ao catálogo deste ministério e selecionada no formulário.</DialogDescription></DialogHeader><form onSubmit={create} className="space-y-4"><label className="grid gap-2 text-sm font-medium" htmlFor="new-ministry-role">Nome da função<Input id="new-ministry-role" autoFocus required maxLength={80} value={name} disabled={saving} onChange={event=>setName(event.target.value)} placeholder="Ex.: Fotógrafo"/></label>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving||!name.trim()}>{saving?"Criando…":"Criar função"}</Button><Button type="button" variant="outline" disabled={saving} onClick={()=>setOpen(false)}>Cancelar</Button></div></form></DialogContent></Dialog></>;
}
