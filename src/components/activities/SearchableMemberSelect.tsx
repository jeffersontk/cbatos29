"use client";

import { useEffect,useId,useState } from "react";
import { Check,Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export type MemberOption={id:string;name:string};
const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function filterMemberOptions(options:MemberOption[],query:string){
  const terms=normalize(query).split(/\s+/).filter(Boolean);
  return options.filter(option=>terms.every(term=>normalize(option.name).includes(term)));
}

export default function SearchableMemberSelect({options,value,onChange,label="Membro",disabled=false,inlineResults=false,openAbove=false,resultLimit=50}:{options:MemberOption[];value:string;onChange:(id:string)=>void;label?:string;disabled?:boolean;inlineResults?:boolean;openAbove?:boolean;resultLimit?:number}){
  const listId=useId();
  const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[active,setActive]=useState(0);
  const selected=options.find(option=>option.id===value);
  const matches=filterMemberOptions(options,query);
  const filtered=matches.slice(0,resultLimit);
  useEffect(()=>{if(open)document.getElementById(`${listId}-${active}`)?.scrollIntoView({block:"nearest"});},[active,open,listId]);
  function choose(option:MemberOption){onChange(option.id);setQuery("");setOpen(false);setActive(0);}
  return <div className="relative" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
    <input type="hidden" name="memberId" value={value}/>
    <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true"/>
    <Input role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open&&filtered[active]?`${listId}-${active}`:undefined} autoComplete="off" required disabled={disabled} className="pl-9" placeholder="Digite para procurar um membro" value={open?query:selected?.name??""}
      onFocus={()=>{setQuery("");setActive(0);setOpen(true);}}
      onChange={event=>{setQuery(event.target.value);setActive(0);setOpen(true);onChange("");}}
      onKeyDown={event=>{
        if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();setOpen(true);setActive(current=>!open?0:Math.max(0,Math.min(filtered.length-1,current+(event.key==="ArrowDown"?1:-1))));}
        if(event.key==="Enter"&&open){event.preventDefault();if(filtered[active])choose(filtered[active]);}
        if(event.key==="Escape"){event.preventDefault();setOpen(false);}
      }}/>
    <div id={listId} role="listbox" aria-label={`Resultados de ${label}`} hidden={!open} className={`${inlineResults ? "relative mt-2 max-h-44" : openAbove ? "absolute inset-x-0 bottom-full z-40 mb-2 max-h-44 shadow-lg" : "absolute inset-x-0 top-full z-40 mt-1 max-h-64 shadow-lg"} overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 text-popover-foreground`}>
      {matches.length>resultLimit&&<p className="p-2 text-xs text-muted-foreground">Mostrando {resultLimit} resultados. Digite mais letras para refinar.</p>}
      {!filtered.length&&<p className="p-3 text-sm text-muted-foreground">Nenhum membro encontrado.</p>}
      {filtered.map((option,index)=><button id={`${listId}-${index}`} role="option" aria-selected={option.id===value} tabIndex={-1} type="button" key={option.id} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${index===active?"bg-muted":"hover:bg-muted"}`} onMouseDown={event=>event.preventDefault()} onMouseEnter={()=>setActive(index)} onClick={()=>choose(option)}><span className="break-words">{option.name}</span>{option.id===value&&<Check className="size-4 shrink-0" aria-hidden="true"/>}</button>)}
    </div>
  </div>;
}
