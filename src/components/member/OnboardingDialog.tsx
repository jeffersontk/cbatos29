"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { filterOnboardingOptions, type MemberOnboardingData } from "@/lib/community/onboarding";

export default function OnboardingDialog({onCompleted}:{onCompleted?:()=>void} = {}) {
  const [data, setData] = useState<MemberOnboardingData | null>(null);
  const [open, setOpen] = useState(false);
  const [ministryIds, setMinistryIds] = useState<string[]>([]);
  const [cellId, setCellId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({name:"",phone:"",neighborhood:""});
  const [ministrySearch, setMinistrySearch] = useState("");
  const [cellSearch, setCellSearch] = useState("");
  const stepHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if(open) stepHeading.current?.focus(); }, [step, open]);

  useEffect(() => {
    let active = true;
    fetch("/api/onboarding", { cache: "no-store" }).then(async response => {
      if (!response.ok) return;
      const result = await response.json() as { data?: MemberOnboardingData };
      if (!active || !result.data) return;
      const next=result.data;
      let draft:{ministryIds?:string[];cellId?:string}={};let deferred=false;
      try {const saved=JSON.parse(sessionStorage.getItem(`atos29:onboarding-draft:${next.memberId}`)||"{}");if(saved&&typeof saved==="object")draft=saved;deferred=sessionStorage.getItem(`atos29:onboarding-deferred:${next.memberId}`)==="1";}catch{}
      setData(next);
      if(next.registration){setProfile({name:next.registration.name,phone:next.registration.phone,neighborhood:next.registration.neighborhood});setStep(-1);}
      setMinistryIds(Array.isArray(draft.ministryIds)?draft.ministryIds.filter(id=>next.ministries.some(item=>item.id===id)):next.selectedMinistryIds);
      setCellId(next.pendingCellId??next.currentCellId??(next.cells.some(cell=>cell.id===draft.cellId)?draft.cellId!:""));
      setOpen(!next.completed&&(!deferred||!!next.registration));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const reopen = () => {if(data?.completed){window.location.assign("/portal/ministerios");return;}setOpen(true);};
    window.addEventListener("atos29:onboarding-open", reopen);
    return () => window.removeEventListener("atos29:onboarding-open", reopen);
  }, [data?.completed]);
  useEffect(() => {
    if (data?.memberId) try { sessionStorage.setItem(`atos29:onboarding-draft:${data.memberId}`, JSON.stringify({ ministryIds, cellId })); } catch { /* Storage is optional. */ }
  }, [data, ministryIds, cellId]);
  function dismiss() {
    if (saving || data?.registration) return;
    if (data?.memberId) try { sessionStorage.setItem(`atos29:onboarding-deferred:${data.memberId}`, "1"); } catch { /* Storage is optional. */ }
    setOpen(false);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ministryIds, cellId: cellId || null, ...(data?.registration?{profile}:{}) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.data?.completed) throw new Error(result?.error || result?.message || "Não foi possível salvar suas escolhas. Tente novamente.");
      setData(current=>current?{...current,registration:undefined,completed:true}:current);
      setOpen(false);
      onCompleted?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível salvar suas escolhas. Tente novamente.");
    } finally { setSaving(false); }
  }

  return <Dialog open={open} onOpenChange={next => { if (!saving) { if(next)setOpen(true); else dismiss(); } }}>
    <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-xl">
      <DialogHeader className="shrink-0"><DialogTitle>{data?.registration?"Finalize seu cadastro":"Boas-vindas ao portal"}</DialogTitle><DialogDescription>{data?.registration?"Sua liderança e suas células já estão vinculadas ao seu e-mail. Confira seus dados para concluir o primeiro acesso.":"Vamos conhecer sua participação na igreja. Você pode preencher em poucos passos."}</DialogDescription></DialogHeader>
      {data?.canComplete === false && <div className="space-y-4"><p role="status" className="text-sm">{data.eligibilityMessage}</p><Button type="button" onClick={dismiss}>Entendi</Button></div>}
      {data?.canComplete !== false && <ol aria-label="Etapas do primeiro acesso" className={`grid shrink-0 gap-2 text-xs ${data?.registration?"grid-cols-4":"grid-cols-3"}`}>
        {(data?.registration?["Cadastro","Ministérios", "Célula", "Conferência"]:["Ministérios", "Célula", "Conferência"]).map((label,index)=><li key={label} aria-current={step===(data?.registration?index-1:index)?"step":undefined} className={`border-t-4 pt-2 ${(data?.registration?index-1:index)<=step?"border-primary text-primary":"border-muted text-muted-foreground"}`}><span className="font-semibold">{index+1}.</span> {label}</li>)}
      </ol>}
      {data && data.canComplete !== false && <form className="flex min-h-0 flex-col gap-4" onSubmit={event => { event.preventDefault(); if(step<2){if(step===-1&&(!profile.name.trim()||!profile.neighborhood.trim()))return;setStep(step+1);} else void save(); }}>
        <div className="min-h-0 space-y-4 overflow-y-auto pr-1" key={step}>
          <h3 tabIndex={-1} ref={stepHeading} className="font-semibold outline-none">{step===-1?"Confira seus dados":step===0?"Em quais ministérios você atua?":step===1?"De qual célula você participa?":"Confira suas escolhas"}</h3>
          {step===-1 && data.registration && <div className="space-y-4">
            <p className="break-all text-sm text-muted-foreground">E-mail de acesso: {data.registration.email}</p>
            <label className="block space-y-2 text-sm">Nome completo<input required autoComplete="name" value={profile.name} maxLength={250} onChange={e=>setProfile({...profile,name:e.target.value})} className="min-h-11 w-full rounded-lg border bg-background px-3" /></label>
            <label className="block space-y-2 text-sm">Telefone (opcional)<input type="tel" autoComplete="tel" value={profile.phone} maxLength={40} onChange={e=>setProfile({...profile,phone:e.target.value})} className="min-h-11 w-full rounded-lg border bg-background px-3" /></label>
            <label className="block space-y-2 text-sm">Bairro<input required autoComplete="address-level2" value={profile.neighborhood} maxLength={250} onChange={e=>setProfile({...profile,neighborhood:e.target.value})} className="min-h-11 w-full rounded-lg border bg-background px-3" /></label>
          </div>}
          {step===0 && <>
            <p className="text-sm text-muted-foreground">Selecione quantos desejar. Também pode indicar onde gostaria de participar.</p>
            <label className="block space-y-2 text-sm">Buscar ministério<input type="search" value={ministrySearch} onChange={event=>setMinistrySearch(event.target.value)} placeholder="Nome do ministério" className="min-h-11 w-full rounded-lg border bg-background px-3" /></label>
            <p className="text-sm text-muted-foreground" aria-live="polite">{ministryIds.length} selecionado(s) · {filterOnboardingOptions(data.ministries,ministrySearch).length} encontrado(s)</p>
            <fieldset disabled={saving} className="space-y-2"><legend className="sr-only">Ministérios disponíveis</legend>
              <div className="max-h-[30dvh] space-y-2 overflow-y-auto rounded-lg border p-2">
                {filterOnboardingOptions(data.ministries,ministrySearch).map(ministry=><label key={ministry.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border p-3 ${ministryIds.includes(ministry.id)?"border-primary bg-primary/10":"border-border"}`}><input type="checkbox" className="size-4 shrink-0 accent-primary" checked={ministryIds.includes(ministry.id)} onChange={event=>setMinistryIds(current=>event.target.checked?[...current,ministry.id]:current.filter(id=>id!==ministry.id))}/><span className="min-w-0 break-words">{ministry.name}</span></label>)}
                {!filterOnboardingOptions(data.ministries,ministrySearch).length && <p className="p-3 text-sm text-muted-foreground">Nenhum ministério encontrado. Tente outro nome.</p>}
              </div>
              <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={!ministryIds.length} onChange={()=>setMinistryIds([])} />Nenhum ministério no momento</label>
            </fieldset>
          </>}
          {step===1 && <>
            {data.currentCellId || data.pendingCellId ? <div className="space-y-2 rounded-lg border p-4"><p className="font-medium">{data.cells.find(cell=>cell.id===cellId)?.name || "Célula já informada"}</p><p className="text-sm text-muted-foreground">Seu vínculo ou solicitação atual será preservado. Para transferência, acesse Células após concluir.</p></div> : <>
              <label className="block space-y-2 text-sm">Buscar célula<input type="search" value={cellSearch} onChange={event=>setCellSearch(event.target.value)} placeholder="Nome, bairro ou liderança" className="min-h-11 w-full rounded-lg border bg-background px-3" /></label>
              <fieldset className="space-y-2"><legend className="sr-only">Células disponíveis</legend>
                <label className="flex min-h-11 items-center gap-3 text-sm"><input type="radio" name="onboarding-cell" checked={!cellId} onChange={()=>setCellId("")} />Nenhuma célula no momento</label>
                <div className="max-h-[35dvh] space-y-2 overflow-y-auto rounded-lg border p-2">
                  {filterOnboardingOptions(data.cells,cellSearch).map(cell=><label key={cell.id} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 ${cellId===cell.id?"border-primary bg-primary/10":"border-border"}`}><input type="radio" name="onboarding-cell" className="mt-1 size-4 shrink-0 accent-primary" checked={cellId===cell.id} onChange={()=>setCellId(cell.id)}/><span className="min-w-0 break-words"><span className="block font-medium">{cell.name}</span><span className="block text-sm text-muted-foreground">{cell.neighborhood} · {cell.leaders}</span></span></label>)}
                  {!filterOnboardingOptions(data.cells,cellSearch).length && <p className="p-3 text-sm text-muted-foreground">Nenhuma célula encontrada. Busque outro nome, bairro ou liderança.</p>}
                </div>
              </fieldset>
            </>}
          </>}
          {step===2 && <>
            <section className="space-y-2 rounded-lg border p-4"><h4 className="font-medium">Ministérios ({ministryIds.length})</h4>{ministryIds.length?<ul className="list-inside list-disc space-y-1 text-sm">{data.ministries.filter(ministry=>ministryIds.includes(ministry.id)).map(ministry=><li key={ministry.id} className="break-words">{ministry.name}</li>)}</ul>:<p className="text-sm text-muted-foreground">Nenhum ministério no momento</p>}<Button type="button" variant="link" disabled={saving} className="h-auto p-0" onClick={()=>setStep(0)}>Alterar ministérios</Button></section>
            <section className="space-y-2 rounded-lg border p-4"><h4 className="font-medium">Célula</h4><p className="break-words text-sm">{data.cells.find(cell=>cell.id===cellId)?.name || (cellId?"Célula já informada":"Nenhuma célula no momento")}</p><Button type="button" variant="link" disabled={saving} className="h-auto p-0" onClick={()=>setStep(1)}>Alterar célula</Button></section>
            <p className="text-sm text-muted-foreground">A liderança confere as informações. Estas escolhas não concedem cargos nem confirmam vínculos automaticamente.</p>
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-4">
          {!data.registration&&<Button type="button" variant="ghost" disabled={saving} onClick={dismiss}>Agora não</Button>}
          <div className="flex gap-2">{step>(data.registration?-1:0) && <Button type="button" variant="outline" disabled={saving} onClick={()=>setStep(step-1)}>Voltar</Button>}<Button type="submit" disabled={saving}>{saving?"Salvando…":step<2?"Continuar":"Concluir"}</Button></div>
        </div>
      </form>}
    </DialogContent>
  </Dialog>;
}
