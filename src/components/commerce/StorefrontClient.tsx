"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CartLine, CommerceSnapshot } from "@/lib/commerce/types";
import CheckoutPanel, { type CheckoutContact } from "./CheckoutPanel";
import { CommerceFeedback, useCommerceData } from "./CommerceControls";
import StoreCatalog, { cartLineKey } from "./StoreCatalog";

export default function StorefrontClient({ initialData, contact, initialTime }: {
  initialData: CommerceSnapshot;
  contact?: CheckoutContact;
  initialTime?: number;
}) {
  const { data, busy, feedback, refresh, showError, clearFeedback } = useCommerceData(initialData, contact ? "member" : "public");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [asOf, setAsOf] = useState(initialTime);
  const [checkingOut, setCheckingOut] = useState(false);

  function add(line: CartLine) {
    const key = cartLineKey(line);
    const exists = cart.some((item) => cartLineKey(item) === key);
    if (cart.length >= 50 && !exists) {
      showError("O pedido comporta até 50 itens diferentes.");
      return;
    }
    clearFeedback();
    setCart((current) => {
      if (current.some((item) => cartLineKey(item) === key)) {
        return current.map((item) => cartLineKey(item) === key ? line : item);
      }
      return current.length < 50 ? [...current, line] : current;
    });
  }

  async function updateCatalog() {
    if (await refresh()) setAsOf(Date.now());
  }

  function finishCheckout() {
    setCart([]);
    void updateCatalog();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline"><a href="#pedido">Ver pedido{cart.length > 0 && ` (${cart.length})`}</a></Button>
        <Button type="button" variant="ghost" disabled={checkingOut || busy} onClick={() => void updateCatalog()}>
          <RefreshCw aria-hidden="true" /> Atualizar catálogo
        </Button>
      </div>
      <CommerceFeedback busy={busy} feedback={feedback} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)]">
        <fieldset className="min-w-0" disabled={checkingOut || busy}>
          <legend className="sr-only">Catálogo da loja</legend>
          <StoreCatalog products={data.products} events={data.events} viewer={data.viewer} cart={cart} add={add} asOf={asOf} />
        </fieldset>
        <CheckoutPanel cart={cart} data={data} contact={contact} asOf={asOf} busy={checkingOut}
          onBusyChange={setCheckingOut} onRemove={(key) => setCart((current) => current.filter((item) => cartLineKey(item) !== key))}
          onSuccess={finishCheckout} />
      </div>
    </div>
  );
}
