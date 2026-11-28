"use client";

import { useState } from "react";
import { Check, Copy, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PixDonation({pixKey,beneficiary}:{pixKey:string;beneficiary:string}) {
  const [status,setStatus]=useState<"idle"|"copied"|"error">("idle");
  const configured=!!pixKey && pixKey!=="29.654.539/0001-46";
  async function copy() {
    try { await navigator.clipboard.writeText(pixKey);setStatus("copied"); }
    catch { setStatus("error"); }
  }
  return <div className="min-w-0 space-y-5 rounded-2xl border bg-card p-5 sm:p-7">
    <div className="flex items-center gap-3"><span className="rounded-xl bg-primary/10 p-2.5 text-primary"><Heart className="size-5" aria-hidden="true"/></span><h3 className="text-lg font-semibold">Doação via Pix</h3></div>
    <div className="space-y-2"><p className="text-sm text-muted-foreground">Chave Pix</p><p className="select-all break-all rounded-xl bg-muted/60 px-4 py-3 font-mono text-base font-medium sm:text-lg">{pixKey}</p></div>
    {configured ? <>
      {beneficiary&&<p className="break-words text-sm text-muted-foreground">Beneficiário: <span className="font-medium text-foreground">{beneficiary}</span></p>}
      <Button type="button" className="w-full" onClick={()=>void copy()}>{status==="copied"?<Check aria-hidden="true"/>:<Copy aria-hidden="true"/>}{status==="copied"?"Chave copiada":"Copiar chave Pix"}</Button>
      <p className="text-xs leading-relaxed text-muted-foreground">Faça a doação no aplicativo do seu banco e confira o beneficiário antes de confirmar.</p>
    </> : <p className="text-sm leading-relaxed text-muted-foreground">Chave ilustrativa. A chave Pix oficial será disponibilizada em breve.</p>}
    <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{status==="error"?"Não foi possível copiar automaticamente. Selecione e copie a chave acima.":status==="copied"?"Chave Pix copiada para a área de transferência.":null}</p>
  </div>;
}
