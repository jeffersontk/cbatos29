"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isoFromLocal, localFromIso } from "@/lib/activities/dates";
import type { StoreProduct } from "@/lib/commerce/types";
import { CommerceField, CommerceInput, priceToCents } from "./CommerceControls";

const limit = 100000;

export default function StoreProductEditor({ product, busy, onSave, onClose, showError, onDirtyChange }: {
  onDirtyChange?: (dirty: boolean) => void;
  product?: StoreProduct;
  busy: boolean;
  onSave: (product: Partial<StoreProduct>) => void;
  onClose: () => void;
  showError: (message: string) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef("");
  const dirty = useRef(false);
  useEffect(() => {
    const serialize = () => JSON.stringify([Array.from(new FormData(formRef.current!)), formRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked]);
    baseline.current = serialize();
    const change = () => { dirty.current = serialize() !== baseline.current; onDirtyChange?.(dirty.current); };
    const form = formRef.current!;
    form.addEventListener("change", change); form.addEventListener("input", change);
    const unload = (event: BeforeUnloadEvent) => { if (dirty.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", unload);
    return () => { form.removeEventListener("change", change); form.removeEventListener("input", change); window.removeEventListener("beforeunload", unload); };
  }, [onDirtyChange]);
  const [preorderEnabled, setPreorderEnabled] = useState(product?.preorderEnabled ?? false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    const priceCents = priceToCents(text("price"));
    if (priceCents === null || priceCents > 100000000) {
      showError("Informe um preço em reais com até duas casas decimais, como 30,50.");
      return;
    }
    const stock = Number(text("stock"));
    const next: Partial<StoreProduct> = {
      ...(product ? { id: product.id } : {}),
      name: text("name"),
      category: text("category"),
      description: text("description"),
      priceCents,
      preorderEnabled,
      ...(stock !== product?.stock && { stock }),
    };
    if (fields.has("preorderRules")) {
      const localDeadline = text("deadline");
      const deadline = localDeadline ? isoFromLocal(localDeadline) : null;
      if (localDeadline && !deadline) {
        showError("Informe uma data e hora válidas para o fim das encomendas.");
        return;
      }
      const preorderMinQty = Number(text("minimum"));
      const preorderMaxQty = Number(text("maximum"));
      const preorderCapacity = Number(text("capacity"));
      if (preorderMaxQty < preorderMinQty || (preorderEnabled && preorderCapacity < preorderMinQty)) {
        showError("A quantidade mínima precisa caber na capacidade e no limite por pedido.");
        return;
      }
      Object.assign(next, {
        preorderRules: text("preorderRules"),
        preorderDeadline: deadline,
        preorderCapacity,
        preorderLeadDays: Number(text("lead")),
        preorderMinQty,
        preorderMaxQty,
      });
    }
    onSave(next);
  }

  const price = product ? (product.priceCents / 100).toFixed(2).replace(".", ",") : "";

  return (
    <form ref={formRef} method="post" onSubmit={submit} className="space-y-4 rounded-xl border bg-background p-4">
      <h3 className="font-semibold">{product ? `Editar ${product.name}` : "Novo produto"}</h3>
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <CommerceInput label="Nome" name="name" defaultValue={product?.name} required maxLength={250} />
          <CommerceInput label="Categoria" name="category" defaultValue={product?.category} required maxLength={250} />
        </div>
        <CommerceField label="Descrição">
          <Textarea name="description" defaultValue={product?.description} maxLength={3000} rows={3} />
        </CommerceField>
        <div className="grid gap-3 sm:grid-cols-2">
          <CommerceInput label="Preço em reais" name="price" inputMode="decimal" placeholder="0,00" defaultValue={price} required />
          <CommerceInput label="Estoque disponível" name="stock" type="number" min={0} max={limit} step={1} defaultValue={product?.stock ?? 0} required />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={preorderEnabled} onChange={(event) => setPreorderEnabled(event.target.checked)} className="size-4 accent-primary" />
          Aceitar encomendas
        </label>
        <div className={preorderEnabled ? "space-y-4 border-t pt-4" : "hidden"}>
          <fieldset disabled={!preorderEnabled} className="space-y-4">
            <legend className="mb-3 text-sm font-semibold">Regras de encomenda</legend>
            <CommerceField label="Regras para o cliente">
              <Textarea name="preorderRules" defaultValue={product?.preorderRules} required maxLength={3000} rows={3} />
            </CommerceField>
            <CommerceInput label="Fim das encomendas (horário de Brasília, opcional)" name="deadline" type="datetime-local"
              defaultValue={product?.preorderDeadline ? localFromIso(product.preorderDeadline) : ""} />
            <div className="grid gap-3 sm:grid-cols-2">
              <CommerceInput label="Capacidade total" name="capacity" type="number" min={Math.max(1, product?.preorderReserved ?? 0)} max={limit} step={1}
                defaultValue={product?.preorderCapacity || 1} required />
              <CommerceInput label="Prazo em dias" name="lead" type="number" min={0} max={3650} step={1} defaultValue={product?.preorderLeadDays ?? 0} required />
              <CommerceInput label="Quantidade mínima" name="minimum" type="number" min={1} max={limit} step={1}
                defaultValue={product?.preorderMinQty ?? 1} required />
              <CommerceInput label="Quantidade máxima" name="maximum" type="number" min={1} max={limit} step={1}
                defaultValue={product?.preorderMaxQty ?? 1} required />
            </div>
            {product && <p className="text-xs text-muted-foreground">Versão atual {product.rulesVersion} · {product.preorderReserved} unidade(s) reservada(s)</p>}
          </fieldset>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Salvar produto</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Fechar edição</Button>
        </div>
      </fieldset>
    </form>
  );
}
