"use client";

import PaginatedList from "@/components/common/PaginatedList";

import { useState } from "react";
import { LockKeyhole, Plus, RefreshCw } from "lucide-react";

import { CommerceFeedback, useCommerceData } from "@/components/commerce/CommerceControls";
import EnterpriseCard from "@/components/commerce/EnterpriseCard";
import EnterpriseForm from "@/components/commerce/EnterpriseForm";
import EntrepreneurDirectory from "@/components/commerce/EntrepreneurDirectory";
import { Button } from "@/components/ui/button";
import type { CommerceSnapshot, Enterprise } from "@/lib/commerce/types";

export default function EntrepreneurPortalClient({ initialData }: { initialData: CommerceSnapshot }) {
  const manager = useCommerceData(initialData, "member");
  const { data, busy, feedback } = manager;
  const [editing, setEditing] = useState<{ id?: string } | null>(null);
  const churchMember = Boolean(data.viewer?.churchMember);
  const canEdit = churchMember && Boolean(data.viewer?.entrepreneurVerified);
  const ownEnterprises = data.ownEnterprises.filter(enterprise => enterprise.ownerId === data.viewer?.id);
  const editId = editing?.id;
  const isEditing = canEdit && editing !== null && (!editId || ownEnterprises.some(enterprise => enterprise.id === editId && enterprise.status !== "archived"));

  async function save(enterprise: Partial<Enterprise>) {
    if (await manager.run("enterprise.save", { enterprise })) setEditing(null);
  }

  function archive(enterprise: Enterprise) {
    if (window.confirm(`Arquivar ${enterprise.name}? O negócio ficará disponível somente para consulta.`)) {
      void manager.run("enterprise.archive", { id: enterprise.id });
    }
  }

  return (
    <div className="space-y-10">
      {churchMember ? <EntrepreneurDirectory enterprises={data.enterprises} /> : (
        <section aria-labelledby="business-access" className="flex items-start gap-4 rounded-2xl border bg-card p-5">
          <LockKeyhole aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-2">
            <h2 id="business-access" className="text-lg font-semibold">Vitrine exclusiva para membros da igreja</h2>
            <p className="text-sm text-muted-foreground">O cadastro na plataforma dá acesso à sua conta. Para consultar a vitrine, a administração precisa reconhecer seu vínculo com a igreja.</p>
          </div>
        </section>
      )}

      <section id="meus-negocios" aria-labelledby="own-businesses" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="own-businesses" className="text-2xl font-semibold tracking-tight">Meus negócios</h2>
            {canEdit && <p className="text-sm text-muted-foreground">Com a verificação de empreendedor ativa, seus anúncios entram na vitrine assim que você os publica.</p>}
            {churchMember && !canEdit && <p className="text-sm text-muted-foreground">Para cadastrar, editar e publicar negócios, solicite à administração a verificação como empreendedor.</p>}
            {!canEdit && ownEnterprises.some(enterprise => enterprise.status === "published") && <p className="text-sm text-muted-foreground">Suas publicações ficam ocultas na vitrine até que seu vínculo com a igreja e sua verificação como empreendedor estejam ativos.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void manager.refresh()}><RefreshCw aria-hidden="true" className="h-4 w-4" />Atualizar</Button>
            {canEdit && <Button type="button" size="sm" disabled={busy || isEditing} onClick={() => setEditing({})}><Plus aria-hidden="true" className="h-4 w-4" />Novo negócio</Button>}
          </div>
        </div>
        <CommerceFeedback busy={busy} feedback={feedback} />
        {isEditing && <EnterpriseForm key={editId ?? "new"} enterprise={ownEnterprises.find(enterprise => enterprise.id === editId)} busy={busy} onSave={save} onCancel={() => setEditing(null)} />}
        {!ownEnterprises.length && !isEditing && <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">Você ainda não cadastrou um negócio.</p>}
        {ownEnterprises.length > 0 && (
          <PaginatedList items={ownEnterprises} label="Meus negócios">{pageItems => <div className="grid gap-4 md:grid-cols-2">
            {pageItems.map(enterprise => (
              (
                <EnterpriseCard key={enterprise.id} enterprise={enterprise} showStatus>
                  {canEdit && enterprise.status !== "archived" && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" type="button" aria-label={`Editar negócio ${enterprise.name}`} disabled={busy || isEditing} onClick={() => setEditing({ id: enterprise.id })}>Editar negócio</Button>
                      <Button size="sm" variant="outline" type="button" aria-label={`Arquivar ${enterprise.name}`} disabled={busy || isEditing} onClick={() => archive(enterprise)}>Arquivar</Button>
                    </div>
                  )}
                </EnterpriseCard>
              )
            ))}
          </div>}</PaginatedList>
        )}
      </section>
    </div>
  );
}
