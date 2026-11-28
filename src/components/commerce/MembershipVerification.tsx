"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CommunityMember } from "@/lib/community/types";
import { CommerceFeedback } from "./CommerceControls";

export default function MembershipVerification({ member, updated }: { member: CommunityMember; updated: () => Promise<unknown> }) {
  const [churchMember, setChurchMember] = useState(Boolean(member.churchMember));
  const [entrepreneurVerified, setEntrepreneurVerified] = useState(Boolean(member.entrepreneurVerified));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{error:boolean;message:string}|null>(null);
  const pending = useRef(false);
  async function save() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setFeedback(null);
    try {
      const response = await fetch("/api/commerce", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"membership.verify",payload:{id:member.id,churchMember,entrepreneurVerified:churchMember && entrepreneurVerified}}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.message || "Não foi possível verificar o vínculo.");
      await updated(); setFeedback({error:false,message:"Verificação atualizada."});
    } catch(error) { setFeedback({error:true,message:error instanceof Error?error.message:"Operação não concluída."}); }
    finally { pending.current=false;setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border bg-muted/30 p-4"><h3 className="font-semibold">Vínculo reconhecido pela igreja</h3><p className="text-xs text-muted-foreground">Uma conta na plataforma não comprova membresia. Confirme estes vínculos conforme os registros da igreja.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={churchMember} disabled={busy||member.archived} onChange={event=>{setChurchMember(event.target.checked);if(!event.target.checked)setEntrepreneurVerified(false);}} />Membro da igreja verificado</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={entrepreneurVerified} disabled={busy||member.archived||!churchMember} onChange={event=>setEntrepreneurVerified(event.target.checked)} />Empreendedor verificado — pode publicar seus negócios</label><Button size="sm" type="button" disabled={busy||member.archived} onClick={()=>void save()}>Salvar verificação</Button><CommerceFeedback busy={busy} feedback={feedback} /></section>;
}
