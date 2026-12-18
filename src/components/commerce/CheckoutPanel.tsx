"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CartLine, CheckoutInput, CheckoutResult, CommerceSnapshot } from "@/lib/commerce/types";
import { CommerceFeedback, CommerceField, CommerceInput, formatMoney } from "./CommerceControls";
import { cartLineKey } from "./StoreCatalog";

type Feedback = { error: boolean; message: string } | null;
export type CheckoutContact = { name: string; email: string };
export type CheckoutDraft = { name?: string; email?: string; phone?: string; notes?: string };
type CheckoutConfirmation = { code: string; accessToken: string; message: string };

export default function CheckoutPanel({ cart, data, contact, asOf, busy, onBusyChange, onRemove, onSuccess, draft, onDraftChange }: {
  draft?: CheckoutDraft;
  onDraftChange?: (draft:CheckoutDraft)=>void;
  cart: CartLine[];
  data: CommerceSnapshot;
  contact?: CheckoutContact;
  asOf?: number;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onRemove: (key: string) => void;
  onSuccess: () => void;
}) {
  const pending = useRef(false);
  const attempt = useRef<{ requestId: string; receiptToken: string } | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [receipt, setReceipt] = useState<CheckoutConfirmation | null>(null);

  const lines = cart.map((line) => {
    const key = cartLineKey(line);
    if (line.kind === "event") {
      const event = data.events.find((item) => item.id === line.eventId);
      return {
        key, line, name: event?.title ?? "Evento indisponível", priceCents: event?.priceCents ?? 0,
        label: "Ingresso", unavailable: !event || event.available <= 0 || (event.admission === "paid_members" && !data.viewer?.churchMember),
      };
    }
    const product = data.products.find((item) => item.id === line.productId);
    const preorder = line.mode === "preorder" ? product : undefined;
    const closed = preorder?.preorderDeadline && asOf !== undefined && Date.parse(preorder.preorderDeadline) <= asOf;
    return {
      key, line, name: product?.name ?? "Produto indisponível", priceCents: product?.priceCents ?? 0,
      label: line.mode === "preorder" ? "Encomenda" : "Em estoque",
      unavailable: !product || product.archived || (line.mode === "stock"
        ? line.quantity > product.stock
        : !product.preorderEnabled || !!closed || line.quantity < product.preorderMinQty
          || line.quantity > product.preorderMaxQty || line.quantity > product.preorderCapacity - product.preorderReserved),
      preorder,
    };
  });
  const totalCents = lines.reduce((sum, item) => sum + item.priceCents * item.line.quantity, 0);
  const hasUnavailable = lines.some((item) => item.unavailable);
  const hasProducts = cart.some((line) => line.kind === "product");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !lines.length || hasUnavailable) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const phone = String(fields.get("phone") ?? "").trim();
    if (!/^[0-9+()\s.-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g, ""))) {
      setFeedback({ error: true, message: "Informe um telefone válido com DDD." });
      return;
    }

    const items: CartLine[] = [];
    for (const { key, line, preorder } of lines) {
      if (line.kind === "product" && preorder) {
        if (fields.get(key) !== String(preorder.rulesVersion)) {
          setFeedback({ error: true, message: "Aceite as regras de cada encomenda para continuar." });
          return;
        }
        items.push({ ...line, acceptedRulesVersion: preorder.rulesVersion });
      } else {
        items.push(line);
      }
    }

    pending.current = true;
    onBusyChange(true);
    setFeedback(null);
    try {
      if (!attempt.current) {
        try { attempt.current = JSON.parse(sessionStorage.getItem("atos-checkout-attempt") ?? "null"); } catch { /* Optional storage. */ }
        if (!attempt.current || !/^[A-Za-z0-9_-]{43}$/.test(attempt.current.receiptToken)) {
          const bytes = crypto.getRandomValues(new Uint8Array(32));
          attempt.current = { requestId: crypto.randomUUID(), receiptToken: btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
          try { sessionStorage.setItem("atos-checkout-attempt", JSON.stringify(attempt.current)); } catch { /* Memory retry remains available. */ }
        }
      }
      const payload: CheckoutInput = {
        ...attempt.current,
        name: String(fields.get("name") ?? "").trim(),
        email: String(fields.get("email") ?? "").trim(),
        phone, notes: String(fields.get("notes") ?? "").trim(), items,
      };
      const response = await fetch("/api/commerce/checkout", {
        method: "POST",
        credentials: contact ? "same-origin" : "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as Partial<CheckoutResult> & { error?: string };
      if (!response.ok || !result.order || !Array.isArray(result.tickets) || !result.accessToken) {
        throw new Error(result.error || "Não foi possível enviar o pedido.");
      }
      setReceipt({ code: result.order.code, accessToken: result.accessToken, message: result.message ?? "Pedido recebido." });
      attempt.current = null;
      try { sessionStorage.removeItem("atos-checkout-attempt"); } catch { /* Optional storage. */ }
      form.reset();
      onSuccess();
      window.location.assign(`/loja/pedido#token=${encodeURIComponent(result.accessToken)}`);
    } catch (error) {
      setFeedback({
        error: true,
        message: error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message
          : "A resposta do pedido não chegou. Tente enviar novamente para evitar duplicidade.",
      });
    } finally {
      pending.current = false;
      onBusyChange(false);
    }
  }

  return (
    <section id="pedido" aria-labelledby="checkout-title" className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-sm">
      <h2 id="checkout-title" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <ShoppingBag aria-hidden="true" className="size-5 text-primary" /> Seu pedido
      </h2>
      {receipt && (
        <div role="status" className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <p className="flex items-start gap-2 font-medium"><CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{receipt.message}</p>
          <p>Pedido {receipt.code}. Guarde o link para acompanhar os itens, a retirada e os ingressos.</p>
          <Button asChild size="sm">
            <a href={`/loja/pedido#token=${encodeURIComponent(receipt.accessToken)}`} rel="noreferrer">Acompanhar pedido</a>
          </Button>
        </div>
      )}
      {!lines.length && (
        <p className="mt-4 text-sm text-muted-foreground">
          {receipt ? "Adicione um item para fazer um novo pedido." : "Adicione produtos ou ingressos para começar."}
        </p>
      )}
      <CommerceFeedback busy={busy} feedback={feedback} />
      {lines.length > 0 && (
        <form method="post" onSubmit={submit} className="mt-4" onInput={event=>{if(onDraftChange){const fields=new FormData(event.currentTarget);onDraftChange({name:String(fields.get('name')??''),email:String(fields.get('email')??''),phone:String(fields.get('phone')??''),notes:String(fields.get('notes')??'')});}}}>
          <fieldset disabled={busy} className="space-y-4">
            <ul className="divide-y divide-border rounded-xl border">
              {lines.map(({ key, line, name, priceCents, label, unavailable, preorder }) => (
                <li key={key} className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{name}</p>
                      <p className="text-xs text-muted-foreground">{label} · {line.quantity} × {formatMoney(priceCents)}</p>
                    </div>
                    <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0"
                      aria-label={`Remover ${name} (${label})`} onClick={() => onRemove(key)}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                  {unavailable && <p className="text-xs font-medium text-destructive">Remova ou ajuste este item no catálogo para continuar.</p>}
                  {preorder && !unavailable && (
                    <div className="space-y-2 rounded-lg bg-muted/60 p-3 text-sm">
                      <p className="whitespace-pre-wrap">{preorder.preorderRules}</p>
                      <label className="flex items-start gap-2">
                        <input key={preorder.rulesVersion} name={key} type="checkbox" value={preorder.rulesVersion} required className="mt-1 size-4 shrink-0 accent-primary" />
                        <span>Aceito as regras da encomenda de {name} (versão {preorder.rulesVersion}).</span>
                      </label>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex justify-between gap-4 text-sm font-semibold">
              <span>Total estimado</span>
              <span className="tabular-nums">{formatMoney(totalCents)}</span>
            </div>
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-semibold">Contato para o pedido</h3>
              {!contact && <p className="text-sm text-muted-foreground">Você pode pedir como visitante.</p>}
              {contact && cart.some((line) => line.kind === "event") && (
                <p className="text-sm text-muted-foreground">Os ingressos deste pedido serão emitidos para {contact.name}.</p>
              )}
              <CommerceInput label="Nome" name="name" autoComplete="name" defaultValue={draft?.name??contact?.name} maxLength={250} required />
              <CommerceInput label="E-mail" name="email" type="email" autoComplete="email" defaultValue={draft?.email??contact?.email} maxLength={254} required />
              <CommerceInput label="Telefone com DDD" name="phone" type="tel" autoComplete="tel" defaultValue={draft?.phone} maxLength={40} required />
              <CommerceField label="Observações (opcional)">
                <Textarea name="notes" defaultValue={draft?.notes} maxLength={3000} rows={3} />
              </CommerceField>
            </div>
            <p className="text-sm text-muted-foreground">
              {hasProducts && <>Local de retirada: {data.pickupLocation}. </>}O pedido não envolve pagamento on-line.
            </p>
            <Button type="submit" className="w-full" disabled={hasUnavailable || busy}>Enviar pedido</Button>
          </fieldset>
        </form>
      )}
      <span className="sr-only" aria-live="polite">{lines.length} {lines.length === 1 ? "item" : "itens"} no pedido.</span>
    </section>
  );
}
