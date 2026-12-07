"use client";

import { useEffect,useState,type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { BroadcastDocument,BroadcastSettings } from "@/lib/landing/types";
import { youtubeEmbed } from "@/lib/landing/youtube";

export default function BroadcastManagementClient({initialData}:{initialData:BroadcastDocument}) {
  const [published,setPublished]=useState(initialData),[draft,setDraft]=useState(initialData.settings);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const dirty=JSON.stringify(draft)!==JSON.stringify(published.settings);
  const embed=youtubeEmbed(draft.watchUrl);
  useEffect(()=>{
    if(!dirty) return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    const navigate=(event:MouseEvent)=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
      const link=event.target instanceof Element?event.target.closest("a[href]"):null;
      if(!(link instanceof HTMLAnchorElement)||link.target==="_blank"||link.hasAttribute("download")) return;
      const target=new URL(link.href,location.href);
      if(target.pathname===location.pathname&&target.search===location.search) return;
      if(!confirm("Sair e descartar as alterações não salvas da transmissão?")){event.preventDefault();event.stopPropagation();}
    };
    window.addEventListener("beforeunload",warn);document.addEventListener("click",navigate,true);
    return()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",navigate,true);};
  },[dirty]);
  function update(key:keyof BroadcastSettings,value:string){setDraft(current=>({...current,[key]:value}));setMessage("");}
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setMessage("");
    try {
      const response=await fetch("/api/broadcast",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:published.revision,settings:draft})});
      const result=await response.json();if(!response.ok) throw new Error(result.error||"Não foi possível publicar a transmissão.");
      setPublished(result.data);setDraft(result.data.settings);setMessage("Transmissão e últimos cultos publicados.");
    }catch(cause){setError(cause instanceof Error?cause.message:"Verifique sua conexão.");}finally{setBusy(false);}
  }
  async function reload(){
    if(dirty&&!confirm("Descartar as alterações e carregar a versão publicada?")) return;
    setBusy(true);setError("");setMessage("");
    try {const response=await fetch("/api/broadcast",{cache:"no-store"});const result=await response.json();if(!response.ok) throw new Error(result.error||"Não foi possível carregar a transmissão.");setPublished(result.data);setDraft(result.data.settings);setMessage("Versão publicada carregada.");}
    catch(cause){setError(cause instanceof Error?cause.message:"Verifique sua conexão.");}finally{setBusy(false);}
  }
  return <div className="mx-auto max-w-4xl space-y-6"><header className="space-y-2"><p className="text-xs font-semibold uppercase tracking-widest text-primary">Ministério de mídia · Transmissão</p><h1 className="text-2xl font-semibold sm:text-3xl">Transmissões e últimos cultos</h1><p className="text-sm leading-relaxed text-muted-foreground">Atualize o culto em destaque e as gravações disponíveis na página Assistir online.</p><Link href="/assistir" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Abrir página pública</Link></header>
    <form onSubmit={save} className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6"><fieldset disabled={busy} className="space-y-5"><legend className="mb-5 text-lg font-semibold">Assistir online</legend>
      <label className="grid gap-2 text-sm font-medium" htmlFor="broadcast-title">Título da transmissão *<Input id="broadcast-title" required maxLength={180} value={draft.watchTitle} onChange={event=>update("watchTitle",event.target.value)}/></label>
      <label className="grid gap-2 text-sm font-medium" htmlFor="broadcast-description">Mensagem da transmissão<Textarea id="broadcast-description" rows={3} maxLength={2000} value={draft.watchDescription} onChange={event=>update("watchDescription",event.target.value)}/></label>
      <label className="grid gap-2 text-sm font-medium" htmlFor="broadcast-url">Link ou iframe da transmissão do YouTube<Textarea id="broadcast-url" rows={3} maxLength={2000} value={draft.watchUrl} onChange={event=>update("watchUrl",event.target.value)}/></label>
      <label className="grid gap-2 text-sm font-medium" htmlFor="broadcast-archive">Últimos cultos (título | link do YouTube, um por linha)<Textarea id="broadcast-archive" rows={5} maxLength={12000} value={draft.watchArchive} onChange={event=>update("watchArchive",event.target.value)}/></label>
      <p className="text-sm leading-relaxed text-muted-foreground">Use até 12 gravações, da mais recente para a mais antiga. Deixe a transmissão vazia quando não houver um link definido.</p>
    </fieldset><div aria-live="polite">{error&&<p role="alert" className="text-sm text-destructive">{error} Suas alterações continuam no formulário.</p>}{message&&<p role="status" className="text-sm">{message}</p>}</div><div className="flex flex-col gap-3 sm:flex-row"><Button disabled={busy||!dirty} type="submit">{busy?"Aguarde…":"Salvar e publicar"}</Button><Button disabled={busy} type="button" variant="outline" onClick={()=>void reload()}>Carregar versão publicada</Button></div><p className="text-xs text-muted-foreground">{dirty?"Você tem alterações não salvas.":"O formulário corresponde à versão publicada."}</p></form>
    {embed&&<section aria-label="Prévia da transmissão" className="space-y-3"><h2 className="text-lg font-semibold">Prévia do vídeo</h2><div className="aspect-video overflow-hidden rounded-xl bg-black"><iframe src={embed} title="Prévia da transmissão" className="h-full w-full border-0" allow="encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div></section>}
  </div>;
}
