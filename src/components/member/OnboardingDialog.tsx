"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { MemberOnboardingData } from "@/lib/community/onboarding";

export default function OnboardingDialog({onCompleted}:{onCompleted?:()=>void} = {}) {
  const [data, setData] = useState<MemberOnboardingData | null>(null);
  const [open, setOpen] = useState(false);
  const [ministryIds, setMinistryIds] = useState<string[]>([]);
  const [cellId, setCellId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/onboarding", { cache: "no-store" }).then(async response => {
      if (!response.ok) return;
      const result = await response.json() as { data?: MemberOnboardingData };
      if (!active || !result.data || result.data.completed) return;
      setData(result.data);
      setMinistryIds(result.data.selectedMinistryIds);
      setCellId(result.data.pendingCellId ?? result.data.currentCellId ?? "");
      setOpen(true);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ministryIds, cellId: cellId || null }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.data?.completed) throw new Error(result?.error || result?.message || "Não foi possível salvar suas escolhas. Tente novamente.");
      setOpen(false);
      onCompleted?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível salvar suas escolhas. Tente novamente.");
    } finally { setSaving(false); }
  }

  return <Dialog open={open} onOpenChange={next => { if (!saving) setOpen(next); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Boas-vindas ao portal</DialogTitle><DialogDescription>Conte como deseja participar. As escolhas serão revisadas pela liderança e não concedem cargos ou vínculos automaticamente.</DialogDescription></DialogHeader>
      {data && <form className="space-y-5" onSubmit={event => { event.preventDefault(); void save(); }}>
        <fieldset disabled={saving} className="space-y-2"><legend className="mb-2 font-medium">Em quais ministérios você atua ou deseja participar?</legend>
          {data.ministries.map(ministry => <label key={ministry.id} className="flex items-center gap-2"><input type="checkbox" checked={ministryIds.includes(ministry.id)} onChange={event => setMinistryIds(current => event.target.checked ? [...current, ministry.id] : current.filter(id => id !== ministry.id))} />{ministry.name}</label>)}
          <label className="flex items-center gap-2"><input type="checkbox" checked={!ministryIds.length} onChange={() => setMinistryIds([])} />Nenhum ministério no momento</label>
        </fieldset>
        <div className="space-y-2"><label htmlFor="onboarding-cell" className="font-medium">Célula</label><select id="onboarding-cell" disabled={saving || Boolean(data.currentCellId || data.pendingCellId)} value={cellId} onChange={event => setCellId(event.target.value)} className="w-full rounded-lg border bg-background p-3">
          <option value="">Nenhuma célula no momento</option>{data.cells.map(cell => <option key={cell.id} value={cell.id}>{cell.name} — {cell.neighborhood} — {cell.leaders}</option>)}
        </select>{(data.currentCellId || data.pendingCellId) && <p className="text-sm text-muted-foreground">Seu vínculo ou solicitação atual será preservado. Para transferência, acesse Células.</p>}</div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Agora não</Button><Button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar escolhas"}</Button></div>
      </form>}
    </DialogContent>
  </Dialog>;
}
