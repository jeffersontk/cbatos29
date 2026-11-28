"use client";

import PaginatedList from "@/components/common/PaginatedList";

import { RefreshCw } from "lucide-react";

import { CommerceFeedback, useCommerceData } from "@/components/commerce/CommerceControls";
import EnterpriseCard from "@/components/commerce/EnterpriseCard";
import { Button } from "@/components/ui/button";
import type { CommerceSnapshot, Enterprise } from "@/lib/commerce/types";

export default function EnterpriseManagementClient({ initialData }: { initialData: CommerceSnapshot }) {
  const manager = useCommerceData(initialData);
  const { data, busy, feedback } = manager;
  if (!data.viewer?.admin) return <p role="alert" className="text-sm text-destructive">Área restrita à administração.</p>;

  function archive(enterprise: Enterprise) {
    if (window.confirm(`Arquivar ${enterprise.name}? O negócio ficará disponível somente para consulta.`)) {
      void manager.run("enterprise.archive", { id: enterprise.id });
    }
  }

  return (
    <section aria-labelledby="registered-businesses" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="registered-businesses" className="text-xl font-semibold">Negócios cadastrados</h2>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void manager.refresh()}><RefreshCw aria-hidden="true" className="h-4 w-4" />Atualizar</Button>
      </div>
      <CommerceFeedback busy={busy} feedback={feedback} />
      {!data.enterprises.length ? <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">Ainda não há negócios cadastrados.</p> : (
        <PaginatedList items={data.enterprises} label="Negócios cadastrados">{pageItems => <div className="grid gap-4 xl:grid-cols-2">
          {pageItems.map(enterprise => (
            <EnterpriseCard key={enterprise.id} enterprise={enterprise} showStatus showOwner>
              {enterprise.status !== "archived" && <Button type="button" size="sm" variant="outline" aria-label={`Arquivar ${enterprise.name}`} disabled={busy} onClick={() => archive(enterprise)}>Arquivar</Button>}
            </EnterpriseCard>
          ))}
        </div>}</PaginatedList>
      )}
    </section>
  );
}
