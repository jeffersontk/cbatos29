"use client";

import { useEffect, useState } from "react";
import type { OrderReceipt as Receipt } from "@/lib/commerce/types";
import OrderReceipt from "./OrderReceipt";

export default function OrderReceiptClient({ pickupLocation }: { pickupLocation: string }) {
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<{ receipt: Receipt } | { error: string } | null>(null);

  useEffect(() => {
    let active: AbortController | undefined;
    async function loadReceipt() {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      const token = new URLSearchParams(location.hash.slice(1)).get("token");
      if (!token) {
        setState({ error: "Abra o link de acompanhamento que apareceu na confirmação do pedido." });
        return;
      }

      setState(null);
      try {
        const response = await fetch("/api/commerce/receipt", {
          headers: { "X-Order-Token": token },
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        });
        const result = await response.json() as Partial<Receipt> & { error?: string };
        if (!response.ok || !result.order || !Array.isArray(result.tickets)) {
          throw new Error(result.error || "Não foi possível localizar esse pedido.");
        }
        if (!controller.signal.aborted) setState({ receipt: { order: result.order, tickets: result.tickets } });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ error: error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message
          : "Não foi possível consultar o pedido. Atualize a página para tentar novamente." });
      }
    }
    void loadReceipt();
    window.addEventListener("hashchange", loadReceipt);
    return () => {
      active?.abort();
      window.removeEventListener("hashchange", loadReceipt);
    };
  }, []);

  if (!state) return <p role="status" className="text-sm text-muted-foreground">Carregando pedido…</p>;
  if ("error" in state) return <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{state.error}</p>;

  return <div className="space-y-4">
    <p className="text-sm">Guarde este link privado para acompanhar seu pedido.</p>
    <button type="button" className="rounded-lg border px-4 py-2 text-sm" onClick={async () => {
      try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch { setCopied(false); }
    }}>Copiar link de acompanhamento</button>
    <a className="ml-3 underline" download={`pedido-${state.receipt.order.code}.txt`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(typeof location === "undefined" ? "" : location.href)}`}>Salvar link</a>
    <p role="status" className="text-sm">{copied ? "Link copiado." : "Você também pode salvar esta página nos favoritos."}</p>
    <OrderReceipt {...state.receipt} pickupLocation={pickupLocation} />
  </div>;
}
