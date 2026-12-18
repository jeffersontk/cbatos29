"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, ShoppingBag, PackageCheck, Search } from "lucide-react";
import Link from "next/link";
import {Sheet,SheetContent,SheetTitle,SheetDescription,SheetTrigger} from "@/components/ui/sheet";
import {formatMoney} from "@/lib/commerce/money";
import { Button } from "@/components/ui/button";
import type { CartLine, CommerceSnapshot } from "@/lib/commerce/types";
import CheckoutPanel, { type CheckoutContact, type CheckoutDraft } from "./CheckoutPanel";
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
  const [cartOpen,setCartOpen]=useState(false);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [draft,setDraft]=useState<CheckoutDraft>({});
  const [added,setAdded]=useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("atos-store-cart") ?? "[]");
      if (Array.isArray(saved)) setCart(saved.slice(0, 50).flatMap((line): CartLine[] => {
        if (!line || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000) return [];
        if (line.kind === "event" && typeof line.eventId === "string") return [{ kind: "event", eventId: line.eventId, quantity: 1 }];
        if (line.kind === "product" && typeof line.productId === "string" && ["stock", "preorder"].includes(line.mode)) return [{ kind: "product", productId: line.productId, mode: line.mode, quantity: line.quantity }];
        return [];
      }));
    } catch { /* Invalid or unavailable storage starts empty. */ }
    setRestored(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (restored) try { localStorage.setItem("atos-store-cart", JSON.stringify(cart)); } catch { /* Storage is optional. */ }
  }, [cart, restored]);
  useEffect(() => {
    const reconcile = () => { setAsOf(Date.now()); if (!document.hidden && !checkingOut) void refreshRef.current(); };
    reconcile();
    const timer = window.setInterval(reconcile, 30000);
    document.addEventListener("visibilitychange", reconcile);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", reconcile); };
  }, [checkingOut]);

  function add(line: CartLine) {
    const key = cartLineKey(line);
    const exists = cart.some((item) => cartLineKey(item) === key);
    if (cart.length >= 50 && !exists) {
      showError("O pedido comporta até 50 itens diferentes.");
      return;
    }
    clearFeedback();
    const name=line.kind==="product"?data.products.find(item=>item.id===line.productId)?.name:data.events.find(item=>item.id===line.eventId)?.title;
    setAdded(`${exists?'Quantidade atualizada':'Item adicionado'}: ${name??'item'}.`);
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
    setDraft({});
    void updateCatalog();
  }

  const count=cart.reduce((sum,line)=>sum+line.quantity,0);
  const total=cart.reduce((sum,line)=>sum+line.quantity*(line.kind==='product'?data.products.find(product=>product.id===line.productId)?.priceCents??0:data.events.find(event=>event.id===line.eventId)?.priceCents??0),0);
  return <div className="min-w-0 space-y-3 sm:space-y-5">
    <Sheet open={cartOpen} onOpenChange={open=>{if(!checkingOut)setCartOpen(open);}}>
      <div className="sticky top-16 z-30 flex min-h-14 items-center justify-between gap-2 bg-background/95 py-1 backdrop-blur-sm sm:top-20">
        <h1 className="min-w-0 text-xl font-semibold tracking-tight sm:text-3xl">Loja Atos 29</h1>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" aria-label="Buscar e filtrar loja" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(open=>!open)}><Search className="size-5" aria-hidden="true"/></Button>
          <SheetTrigger asChild><Button className="min-h-11 gap-2 px-3" aria-label={`Carrinho, ${count} ${count===1?'item':'itens'}`}><ShoppingBag className="size-4" aria-hidden="true"/><span className="hidden sm:inline">Carrinho</span><span className="rounded-full bg-primary-foreground/10 px-1.5 tabular-nums">{count}</span>{count>0&&<span className="hidden border-l border-primary-foreground/30 pl-2 tabular-nums lg:inline">{formatMoney(total)}</span>}</Button></SheetTrigger>
        </div>
      </div>
      <p role="status" aria-live="polite" className={added?'rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary':'sr-only'}>{added}</p>
      {feedback?.error&&<CommerceFeedback feedback={feedback}/>}
      {feedback?.error&&<Button variant="outline" disabled={busy||checkingOut} onClick={()=>void updateCatalog()}>Tentar carregar catálogo novamente</Button>}
      <fieldset className="min-w-0" disabled={checkingOut||busy}><legend className="sr-only">Catálogo da loja</legend>
        <StoreCatalog products={data.products} events={data.events} viewer={data.viewer} cart={cart} add={add} asOf={asOf} filtersOpen={filtersOpen} onFiltersOpen={setFiltersOpen}/>
      </fieldset>
      <div className="grid gap-4 border-t pt-6 text-sm sm:grid-cols-2"><div className="flex gap-3"><MapPin className="size-5 shrink-0 text-primary" aria-hidden="true"/><div><h2 className="font-medium">Perto de você</h2><p className="mt-1 text-muted-foreground">{data.pickupLocation||'Retire seu pedido na igreja após a confirmação da equipe.'}</p></div></div><div className="flex gap-3"><PackageCheck className="size-5 shrink-0 text-primary" aria-hidden="true"/><div><h2 className="font-medium">Encomende com tranquilidade</h2><p className="mt-1 text-muted-foreground">Confira os prazos e regras de cada produto. O pedido será confirmado pela equipe, sem pagamento online.</p></div></div></div>
      {contact&&<Link href="/portal/pedidos" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Meus pedidos e ingressos</Link>}
      <SheetContent side="right" className="storefront-surface flex h-dvh w-full flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 sm:max-w-lg" onInteractOutside={event=>{if(checkingOut)event.preventDefault();}} onEscapeKeyDown={event=>{if(checkingOut)event.preventDefault();}}>
        <SheetTitle className="pr-10 text-2xl">Seu carrinho</SheetTitle><SheetDescription>Revise os itens e envie seu pedido à equipe da igreja.</SheetDescription>
        <CheckoutPanel cart={cart} data={data} contact={contact} draft={draft} onDraftChange={setDraft} asOf={asOf} busy={checkingOut} onBusyChange={setCheckingOut} onRemove={key=>{setCart(current=>current.filter(item=>cartLineKey(item)!==key));setAdded('Carrinho atualizado.');}} onSuccess={finishCheckout}/>
        {!cart.length&&<Button variant="outline" onClick={()=>setCartOpen(false)}>Explorar a loja</Button>}
      </SheetContent>
    </Sheet>
  </div>;
}
