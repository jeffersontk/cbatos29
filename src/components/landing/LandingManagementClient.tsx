"use client";
import Link from "next/link";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { landingPhoto } from "@/lib/landing/photos";
import type { LandingDocument, LandingSettings } from "@/lib/landing/types";
import LandingContent from "./LandingContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type TextField = { key: keyof LandingSettings; label: string; required?: boolean; multiline?: boolean; max?: number };
const photoSlots=[
  {label:"Abertura da landing",idKey:"imageId",presetKey:"imagePreset",altKey:"imageAlt"},
  {label:"Seção Sobre da landing",idKey:"aboutImageId",presetKey:"aboutImagePreset",altKey:"aboutImageAlt"},
  {label:"Página Nossa história",idKey:"historyImageId",presetKey:"historyImagePreset",altKey:"historyImageAlt"},
  {label:"Fundo da página de login",idKey:"loginBackgroundId",presetKey:"loginBackgroundPreset",altKey:"loginBackgroundAlt"},
  {label:"Painel lateral do login",idKey:"loginPanelId",presetKey:"loginPanelPreset",altKey:"loginPanelAlt"},
] as const;
type PhotoSlot=typeof photoSlots[number];
const identityFields: TextField[] = [
  { key: "siteName", label: "Nome da igreja", required: true, max: 80 },
  { key: "siteSubtitle", label: "Subtítulo", max: 120 },
  { key: "aboutLabel", label: "Nome da seção Sobre", required: true, max: 80 },
  { key: "aboutTitle", label: "Título de apresentação", required: true, max: 180 },
  { key: "aboutText", label: "Texto sobre a igreja", required: true, multiline: true, max: 6000 },
  { key: "address", label: "Endereço", max: 300 },
  { key: "serviceTimes", label: "Horários dos cultos", max: 500 },
];
const donationFields: TextField[] = [
  { key: "donationTitle", label: "Título da doação", required: true, max: 180 },
  { key: "donationDescription", label: "Mensagem de doação", multiline: true, max: 2000 },
  { key: "pixKey", label: "Chave Pix", max: 250 },
  { key: "pixBeneficiary", label: "Nome do beneficiário", max: 180 },
];

export default function LandingManagementClient({ initialData,broadcastGroups=[] }: { initialData: LandingDocument;broadcastGroups?:{id:string;label:string}[] }) {
  const [published, setPublished] = useState(initialData);
  const [draft, setDraft] = useState(initialData.settings);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(published.settings);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const confirmNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || (target.pathname === window.location.pathname && target.search === window.location.search)) return;
      if (!window.confirm("Sair e descartar as alterações não salvas?")) {
        event.preventDefault(); event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", confirmNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", confirmNavigation, true);
    };
  }, [dirty]);
  function update<K extends keyof LandingSettings>(key: K, value: LandingSettings[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setMessage("");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/landing", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: draft, revision: published.revision }) });
      const result = await response.json();
      if (!response.ok) { if (response.status === 409) setConflict(true); throw new Error(result.error || result.message || "Não foi possível salvar. Tente novamente."); }
      setPublished(result.data); setDraft(result.data.settings); setConflict(false);
      setMessage("Alterações salvas e publicadas no site.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível salvar. Verifique sua conexão."); }
    finally { setBusy(false); }
  }
  async function reload() {
    if (dirty && !window.confirm("Descartar as alterações não salvas e carregar a versão publicada?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/landing", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.message || "Não foi possível carregar a página publicada.");
      setPublished(result.data); setDraft(result.data.settings); setConflict(false);
      setMessage("Versão publicada carregada.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Verifique sua conexão e tente novamente."); }
    finally { setBusy(false); }
  }
  async function upload(file: File|undefined,slot:PhotoSlot) {
    if (!file) return;
    setError(""); setMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError("Escolha uma imagem JPG, PNG ou WebP de até 10 MB."); return;
    }
    setUploading(true);
    try {
      const body = new FormData(); body.append("file", file);
      const response = await fetch("/api/landing/image", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.message || "Não foi possível enviar a imagem.");
      update(slot.idKey, result.imageId);
      setMessage("Imagem enviada. Confira a prévia e salve para publicá-la.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível enviar a imagem. Tente novamente."); }
    finally { setUploading(false); }
  }
  function fields(items: TextField[]) {
    return items.map(({ key, label, required, multiline, max }) => <label key={key} className="grid gap-2 text-sm font-medium" htmlFor={`landing-${key}`}>
      {label}{required ? " *" : ""}
      {multiline ? <Textarea id={`landing-${key}`} value={String(draft[key])} required={required} maxLength={max} rows={5} onChange={event => update(key, event.target.value)} />
        : <Input id={`landing-${key}`} value={String(draft[key])} required={required} maxLength={max} onChange={event => update(key, event.target.value)} />}
    </label>);
  }
  function photoEditor(slot:PhotoSlot) {
    return <fieldset key={slot.idKey} className="space-y-4 rounded-xl border p-4">
      <legend className="px-2 text-sm font-semibold">{slot.label}</legend>
      <div className="relative aspect-video overflow-hidden rounded-lg bg-muted"><Image src={landingPhoto(draft[slot.presetKey],draft[slot.idKey])} alt={draft[slot.altKey]} fill unoptimized={!!draft[slot.idKey]} sizes="(min-width: 1024px) 650px, 100vw" className="object-cover"/></div>
      <div className="grid gap-2 sm:grid-cols-3">{([["worship","Culto e comunhão"],["building","Nossa igreja"],["community","Comunidade"]] as const).map(([preset,label])=><label key={preset} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm"><input type="radio" name={slot.presetKey} checked={!draft[slot.idKey] && draft[slot.presetKey]===preset} onChange={()=>{setDraft(current=>({...current,[slot.presetKey]:preset,[slot.idKey]:null}));setMessage("");}}/>{label}</label>)}</div>
      <label htmlFor={`landing-${slot.idKey}-upload`} className="grid gap-2 text-sm font-medium">Enviar foto — {slot.label}<Input id={`landing-${slot.idKey}-upload`} type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{void upload(event.target.files?.[0],slot);event.target.value="";}}/><span className="font-normal text-muted-foreground">JPG, PNG ou WebP, até 10 MB. A foto será publicada somente ao salvar.</span></label>
      {fields([{key:slot.altKey,label:`Descrição da imagem — ${slot.label}`,required:true,max:250}])}
    </fieldset>;
  }
  return <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
    <header className="space-y-2"><h1 className="text-2xl font-bold">Página inicial</h1><p className="text-sm text-muted-foreground">Personalize a apresentação da igreja. Ao salvar, as alterações aparecem imediatamente no site. As fotos da landing, da história e do login são independentes. Os dados da loja são gerenciados separadamente.</p></header>
    <form onSubmit={save} className="space-y-6">
      <fieldset disabled={busy || uploading} className="space-y-6 disabled:opacity-70">
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Equipe responsável pelas transmissões</h2><p className="text-sm text-muted-foreground">Vincule o subgrupo Transmissão do ministério Gênesis. Os integrantes ativos e o líder desse grupo terão acesso à transmissão no portal.</p><label htmlFor="landing-broadcastGroupId" className="grid gap-2 text-sm font-medium">Subgrupo responsável<select id="landing-broadcastGroupId" className="min-h-11 w-full rounded-xl border bg-background px-3 text-sm" value={draft.broadcastGroupId??""} onChange={event=>update("broadcastGroupId",event.target.value||null)}><option value="">Somente administradores</option>{broadcastGroups.map(group=><option key={group.id} value={group.id}>{group.label}</option>)}</select></label><Link href="/portal/administracao/transmissao" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Abrir gestão de transmissões e últimos cultos</Link></section>
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Abertura da página</h2><p className="text-sm text-muted-foreground">Configure a foto desta área em Aparência → Abertura da landing.</p>{fields([{key:"heroTitle",label:"Título de boas-vindas",required:true,max:180},{key:"heroDescription",label:"Mensagem de boas-vindas",multiline:true,required:true,max:600}])}</section>
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Identidade e apresentação</h2>{fields(identityFields)}</section>
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Aparência</h2>
          <p className="text-sm text-muted-foreground">Cada área tem sua própria foto. Alterar uma imagem não modifica as demais.</p>
          {photoSlots.map(photoEditor)}
          <label htmlFor="landing-primaryColor" className="grid gap-2 text-sm font-medium">Cor principal<Input id="landing-primaryColor" value={draft.primaryColor} pattern="#[0-9a-fA-F]{6}" required maxLength={7} placeholder="#0D47A1" onChange={event => update("primaryColor", event.target.value)} /><span className="font-normal text-muted-foreground">Use uma cor escura no formato #RRGGBB para manter o texto branco legível.</span></label>
        </section>
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Doação</h2><label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" checked={draft.donationEnabled} onChange={event => update("donationEnabled", event.target.checked)} />Exibir seção de doação</label><p className="text-sm text-muted-foreground">Confira a chave Pix e o beneficiário antes de publicar.</p>{fields(donationFields)}</section>
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-lg font-semibold">Rodapé</h2>{fields([{ key: "footerText", label: "Texto do rodapé", max: 250 }])}</section>
      </fieldset>
      <div aria-live="polite" className="space-y-2">
        {error && <p role="alert" className="rounded-lg border border-destructive p-3 text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="rounded-lg border p-3 text-sm">{message}</p>}
        {conflict && <p className="text-sm">A página foi alterada em outra sessão. Suas edições continuam neste formulário. Carregue a versão publicada para revisar e tentar novamente.</p>}
        {uploading && <p className="text-sm">Enviando imagem…</p>}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button type="submit" disabled={busy || uploading || !dirty}>{busy ? "Aguarde…" : "Salvar e publicar"}</Button>
        <Dialog><DialogTrigger asChild><Button type="button" variant="outline" disabled={uploading}>Ver prévia</Button></DialogTrigger><DialogContent className="max-w-6xl p-0"><DialogHeader className="px-5 pt-5"><DialogTitle>Prévia da página inicial</DialogTitle><DialogDescription>Confira suas alterações antes de salvar. Esta prévia ainda não foi publicada.</DialogDescription></DialogHeader><LandingContent settings={draft} preview /></DialogContent></Dialog>
        <Button type="button" variant="ghost" disabled={busy || uploading} onClick={() => void reload()}>Carregar versão publicada</Button>
      </div>
      <p className="text-sm text-muted-foreground">{dirty ? "Você tem alterações não salvas." : "O formulário corresponde à versão publicada."}</p>
    </form>
  </div>;
}
