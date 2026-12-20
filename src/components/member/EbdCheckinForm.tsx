"use client";

import {useId,useState,type FormEvent} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';

export default function EbdCheckinForm({lessonId,busy,submit}:{lessonId:string;busy:boolean;submit:(lessonId:string,code:string)=>Promise<boolean>}) {
  const id=useId();
  const [code,setCode]=useState('');
  async function confirm(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(/^\d{4}$/.test(code)&&await submit(lessonId,code)){setCode('');window.dispatchEvent(new Event('atos29:ebd-change'));}
  }
  return <form onSubmit={event=>void confirm(event)} className="space-y-3">
    <label htmlFor={id} className="block text-sm font-medium">Código de 4 dígitos informado pelo professor</label>
    <div className="flex flex-wrap items-center gap-3">
      <Input id={id} name="code" type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" minLength={4} maxLength={4} required value={code} onChange={event=>setCode(event.target.value.replace(/[^0-9]/g,'').slice(0,4))} placeholder="0000" disabled={busy} aria-describedby={`${id}-help`} className="ebd-checkin-code h-14 w-40 text-center font-mono text-2xl tracking-[.35em] md:text-2xl"/>
      <Button type="submit" className="min-h-12" disabled={busy||code.length!==4}>{busy?'Confirmando…':'Confirmar presença'}</Button>
    </div>
    <p id={`${id}-help`} className="text-xs leading-relaxed text-muted-foreground">Use o código desta aula. Sua presença será registrada após a confirmação.</p>
  </form>;
}
