"use client";

import PaginatedList from "@/components/common/PaginatedList";

import { useCallback, useRef, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CommerceSnapshot, StoreOrder, StoreProduct } from "@/lib/commerce/types";
import { CommerceFeedback, CommerceField, CommerceSelect, formatMoney, useCommerceData } from "./CommerceControls";
import { orderStatusLabels } from "./OrderReceipt";
import StoreOrderCard, { type StoreOrderDraft } from "./StoreOrderCard";
import StoreProductEditor from "./StoreProductEditor";

export default function StoreManagementClient({ initialData }: { initialData: CommerceSnapshot }) {
  const { data, busy, feedback, run, refresh, showError, clearFeedback } = useCommerceData(initialData);
  const [orderDrafts, setOrderDrafts] = useState<Record<string, StoreOrderDraft>>({});
  const editorDirty = useRef(false);
  const setEditorDirty = useCallback((value: boolean) => { editorDirty.current = value; }, []);
  const [editor, setEditor] = useState<string | null>();
  const [status, setStatus] = useState<StoreOrder["status"] | "">("");
  const editingProduct = data.products.find((product) => product.id === editor);
  const orders = status ? data.orders.filter((order) => order.status === status) : data.orders;

  async function save(product: Partial<StoreProduct>) {
    if (await run("product.save", { product })) { editorDirty.current = false; setEditor(undefined); }
  }

  function openEditor(id: string | null) {
    if (editorDirty.current && !window.confirm("Descartar as alterações do produto?")) return;
    editorDirty.current = false;
    clearFeedback();
    setEditor(id);
  }

  return (
    <DashboardLayout eyebrow="Loja" title="Gestão da loja"
      subtitle="Atualize o catálogo e acompanhe os pedidos até a retirada."
      actions={[{ label: "Abrir loja", href: "/loja", variant: "outline" }]}>
      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}>
          <RefreshCw aria-hidden="true" /> Atualizar
        </Button>
        <span>Retirada em {data.pickupLocation}</span>
      </div>
      <CommerceFeedback busy={busy} feedback={feedback} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section aria-labelledby="catalog-title" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="catalog-title" className="text-xl font-semibold">Catálogo</h2>
            <Button type="button" size="sm" disabled={busy} onClick={() => openEditor(null)}><Plus aria-hidden="true" /> Novo produto</Button>
          </div>
          {editor !== undefined && (
            <StoreProductEditor key={editor ?? "new"} product={editingProduct} busy={busy} onDirtyChange={setEditorDirty}
              onSave={(product) => void save(product)} onClose={() => { if (!editorDirty.current || window.confirm("Descartar as alterações do produto?")) { editorDirty.current = false; setEditor(undefined); } }} showError={showError} />
          )}
          {data.products.length ? (
            <PaginatedList items={data.products} label="Produtos">{pageItems => <ul className="space-y-2">
              {pageItems.map((product) => (
                <li key={product.id} className="space-y-3 rounded-xl border bg-background p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-sm text-muted-foreground">{product.category} · {formatMoney(product.priceCents)} · Estoque {product.stock}</p>
                    </div>
                    {product.archived && <Badge variant="outline">Arquivado</Badge>}
                  </div>
                  {product.preorderEnabled && (
                    <p className="text-sm text-muted-foreground">Encomendas · {product.preorderReserved} de {product.preorderCapacity} reservadas · Regras v{product.rulesVersion}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => openEditor(product.id)}>Editar</Button>
                    <Button type="button" size="sm" variant="ghost" disabled={busy}
                      onClick={() => void run("product.archive", { id: product.id, archived: !product.archived })}>
                      {product.archived ? "Reativar" : "Arquivar"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>}</PaginatedList>
          ) : <p className="text-sm text-muted-foreground">Ainda não há produtos cadastrados.</p>}
        </section>
        <section aria-labelledby="orders-title" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
          <h2 id="orders-title" className="text-xl font-semibold">Pedidos</h2>
          {data.orders.length > 0 && (
            <CommerceField label="Filtrar por etapa">
              <CommerceSelect value={status} onChange={(event) => setStatus(event.target.value as StoreOrder["status"] | "")}>
                <option value="">Todas as etapas</option>
                {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </CommerceSelect>
            </CommerceField>
          )}
          {orders.length ? (
            <PaginatedList items={orders} label="Pedidos" resetKey={status}>{pageItems => <div className="space-y-2">
              {pageItems.map((order) => <StoreOrderCard key={order.id} order={order} busy={busy}
                draft={orderDrafts[order.id]} onDraftChange={draft => setOrderDrafts(current => ({ ...current, [order.id]: draft }))}
                update={async (payload) => {
                  if (await run("order.update", payload)) setOrderDrafts(current => {
                    const remaining = { ...current };
                    delete remaining[order.id];
                    return remaining;
                  });
                }} cancel={(id) => void run("order.cancel", { id })} />)}
            </div>}</PaginatedList>
          ) : <p className="text-sm text-muted-foreground">{status ? "Nenhum pedido nesta etapa." : "Ainda não há pedidos recebidos."}</p>}
        </section>
      </div>
    </DashboardLayout>
  );
}
