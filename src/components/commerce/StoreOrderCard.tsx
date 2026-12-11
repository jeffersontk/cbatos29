"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatActivityDate } from "@/lib/activities/dates";
import type { StoreOrder } from "@/lib/commerce/types";
import { CommerceField, CommerceInput, CommerceSelect, formatMoney } from "./CommerceControls";
import { OrderItems, orderStatusLabels } from "./OrderReceipt";

type NextStatus = Exclude<StoreOrder["status"], "requested" | "cancelled">;

const nextStatus: Partial<Record<StoreOrder["status"], NextStatus>> = {
  requested: "confirmed",
  confirmed: "preparing",
  preparing: "ready",
  ready: "collected",
};

const transitionLabels: Record<NextStatus, string> = {
  confirmed: "Confirmar pedido",
  preparing: "Iniciar preparação",
  ready: "Marcar pronto para retirada",
  collected: "Registrar retirada",
};

export type StoreOrderDraft = {
  sourceKey: string;
  status: StoreOrder["status"];
  pickupInstructions: string;
  pickupCode: string;
};

export function orderDraftKey(order: StoreOrder) {
  return JSON.stringify([order.status, order.pickupInstructions]);
}

type OrderCardProps = {
  order: StoreOrder;
  busy: boolean;
  draft?: StoreOrderDraft;
  onDraftChange?: (draft: StoreOrderDraft) => void;
  update: (payload: { id: string; status: StoreOrder["status"]; pickupInstructions?: string; pickupCode?: string }) => void;
  cancel: (id: string) => void;
};

function OrderEditor({ order, busy, update, next, draft, onDraftChange }: OrderCardProps & { next: NextStatus }) {
  const [localDraft, setLocalDraft] = useState<StoreOrderDraft>({ sourceKey: orderDraftKey(order), status: order.status, pickupInstructions: order.pickupInstructions, pickupCode: "" });
  const currentDraft = draft?.sourceKey === orderDraftKey(order) ? draft : localDraft;
  const { status } = currentDraft;
  function changeDraft(change: Partial<StoreOrderDraft>) {
    const updated = { ...currentDraft, ...change };
    setLocalDraft(updated);
    onDraftChange?.(updated);
  }
  const requiresPickupCode = status === "collected";
  const hasPaidTickets = order.items.some((item) => item.kind === "event" && item.unitPriceCents > 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const instructions = String(form.get("pickupInstructions") ?? "").trim();
    const pickupCode = String(form.get("pickupCode") ?? "").trim();
    update({ id: order.id, status, pickupInstructions: instructions, ...(requiresPickupCode && { pickupCode }) });
  }

  return (
    <>
      <form method="post" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-3">
          <CommerceField label="Etapa do pedido">
            <CommerceSelect value={status} onChange={(event) => changeDraft({ status: event.target.value as StoreOrder["status"] })}>
              <option value={order.status}>Manter etapa atual</option>
              <option value={next}>{next === "confirmed" && hasPaidTickets ? "Confirmar pedido e ingressos" : transitionLabels[next]}</option>
            </CommerceSelect>
          </CommerceField>
          <CommerceField label="Instruções para retirada">
            <Textarea name="pickupInstructions" value={currentDraft.pickupInstructions} onChange={event => changeDraft({ pickupInstructions: event.target.value })} maxLength={3000} rows={2} />
          </CommerceField>
          {next === "collected" && (
            <CommerceInput label="Código de retirada informado pelo cliente" name="pickupCode"
              value={currentDraft.pickupCode} onChange={event => changeDraft({ pickupCode: event.target.value })}
              required={requiresPickupCode} disabled={!requiresPickupCode} autoComplete="off" maxLength={40} />
          )}
          <Button type="submit" size="sm">Salvar pedido</Button>
        </fieldset>
      </form>
    </>
  );
}

export default function StoreOrderCard(props: OrderCardProps) {
  const { order } = props;
  const hasProducts = order.items.some((item) => item.kind === "product");
  const next = !hasProducts && order.status !== "requested" ? undefined : nextStatus[order.status];

  return (
    <details className="group rounded-xl border bg-background">
      <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-2 p-4">
        <span className="min-w-0">
          <span className="block font-semibold">{order.code} · {order.customerName}</span>
          <span className="block text-xs text-muted-foreground">{formatActivityDate(order.createdAt)} · {formatMoney(order.totalCents)}</span>
        </span>
        <span className="flex items-center gap-2">
          <Badge variant="secondary" className="whitespace-normal">{orderStatusLabels[order.status]}</Badge>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
        </span>
      </summary>
      <div className="space-y-4 border-t p-4">
        <dl className="space-y-1 break-words text-sm">
          <div className="flex flex-wrap gap-x-2"><dt className="font-medium">E-mail</dt><dd>{order.customerEmail}</dd></div>
          <div className="flex flex-wrap gap-x-2"><dt className="font-medium">Telefone</dt><dd>{order.customerPhone}</dd></div>
          {order.notes && <div><dt className="font-medium">Observações</dt><dd className="whitespace-pre-wrap text-muted-foreground">{order.notes}</dd></div>}
        </dl>
        <OrderItems items={order.items} />
        {order.status !== "cancelled" && order.status !== "collected" && <>
          <Button type="button" size="sm" variant="outline" disabled={props.busy} className="text-destructive" onClick={() => {
            if (window.confirm(`Cancelar o pedido ${order.code} e liberar os itens e as vagas reservadas?`)) props.cancel(order.id);
          }}>Cancelar pedido</Button>
          {!hasProducts && <p className="text-xs text-muted-foreground">Ingressos já utilizados impedem o cancelamento. Procure a equipe responsável.</p>}
        </>}
        {next ? (
          <OrderEditor key={`${order.status}:${order.pickupInstructions}`} {...props} next={next} />
        ) : order.pickupInstructions && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{order.pickupInstructions}</p>}
      </div>
    </details>
  );
}
