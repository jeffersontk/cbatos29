"use client";
import {useQueryState} from "@/hooks/useQueryState";
import EventDetailsDialog from "./EventDetailsDialog";
import CatalogPhoto from "@/components/commerce/CatalogPhoto";

import PaginatedList from "@/components/common/PaginatedList";

import { type FormEvent } from "react";
import { CalendarDays, Package, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatActivityDate } from "@/lib/activities/dates";
import type { CartLine, CommerceEvent, CommerceViewer, StoreProduct } from "@/lib/commerce/types";
import { CommerceField, CommerceInput, CommerceSelect, formatMoney } from "./CommerceControls";

type ProductLine = Extract<CartLine, { kind: "product" }>;
type SelectLine = (line: CartLine) => void;

export function cartLineKey(line: CartLine) {
  return line.kind === "product" ? `product:${line.productId}:${line.mode}` : `event:${line.eventId}`;
}

function QuantityForm({ line, name, min, max, add, selected }: {
  line: ProductLine;
  name: string;
  min: number;
  max: number;
  add: SelectLine;
  selected: boolean;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (Number.isInteger(quantity) && quantity >= min && quantity <= max) {
      add({ ...line, quantity });
    }
  }

  if (max < min) return null;

  return (
    <form method="post" onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <div className="w-24">
        <CommerceInput name="quantity" label="Quantidade" aria-label={`Quantidade para ${name}`}
          type="number" min={min} max={max} step={1} defaultValue={line.quantity} required />
      </div>
      <Button type="submit" variant={line.mode === "stock" ? "default" : "outline"}>
        {selected ? "Atualizar quantidade" : line.mode === "stock" ? "Adicionar ao pedido" : "Adicionar encomenda"}
      </Button>
    </form>
  );
}

function ProductCard({ product, cart, add, asOf }: { product: StoreProduct; cart: CartLine[]; add: SelectLine; asOf?: number }) {
  const stock = Math.min(product.stock, 100000);
  const capacity = Math.max(0, product.preorderCapacity - product.preorderReserved);
  const maxPreorder = Math.min(product.preorderMaxQty, capacity, 100000);
  const closed = product.preorderDeadline !== null && asOf !== undefined && Date.parse(product.preorderDeadline) <= asOf;
  const selectedStock = cart.find((line) => line.kind === "product" && line.productId === product.id && line.mode === "stock");
  const selectedPreorder = cart.find((line) => line.kind === "product" && line.productId === product.id && line.mode === "preorder");

  return (
    <article className="flex flex-col rounded-2xl border bg-card shadow-sm">
      <CatalogPhoto src={product.imageUrl} alt={product.name} /><div className="space-y-3 p-5">
        <p className="text-xs font-medium text-muted-foreground">{product.category}</p>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <h3 className="text-lg font-semibold tracking-tight">{product.name}</h3>
          <p className="shrink-0 font-semibold tabular-nums text-primary">{formatMoney(product.priceCents)}</p>
        </div>
        {product.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{product.description}</p>}
      </div>
      <div className="mt-auto space-y-3 border-t p-5">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Package aria-hidden="true" className="size-4 text-primary" />
          {stock > 0 ? `${product.stock} em estoque` : "Sem estoque"}
        </p>
        <QuantityForm
          line={{ kind: "product", productId: product.id, mode: "stock", quantity: Math.min(stock, selectedStock?.quantity ?? 1) }}
          name={`${product.name} em estoque`} min={1} max={stock} add={add} selected={!!selectedStock} />
      </div>
      {product.preorderEnabled && (
        <div className="space-y-3 border-t bg-muted/20 p-5">
          <h4 className="font-semibold">Encomenda</h4>
          <dl className="space-y-1 text-sm text-muted-foreground">
            <div className="flex flex-wrap gap-x-2"><dt>Quantidade</dt><dd>De {product.preorderMinQty} a {product.preorderMaxQty} por pedido</dd></div>
            <div className="flex flex-wrap gap-x-2"><dt>Capacidade restante</dt><dd>{capacity}</dd></div>
            <div className="flex flex-wrap gap-x-2"><dt>Previsão de retirada</dt><dd>{product.preorderLeadDays} dia(s)</dd></div>
            {product.preorderDeadline && <div className="flex flex-wrap gap-x-2"><dt>Encomende até</dt><dd>{formatActivityDate(product.preorderDeadline)}</dd></div>}
          </dl>
          {product.preorderRules && <p className="whitespace-pre-wrap text-sm">{product.preorderRules}</p>}
          {closed || maxPreorder < product.preorderMinQty ? (
            <p className="text-sm font-medium text-muted-foreground">{closed ? "Prazo de encomenda encerrado" : "Capacidade de encomenda esgotada"}</p>
          ) : (
            <QuantityForm
              line={{ kind: "product", productId: product.id, mode: "preorder", quantity: Math.min(maxPreorder, selectedPreorder?.quantity ?? product.preorderMinQty) }}
              name={`encomenda de ${product.name}`} min={product.preorderMinQty} max={maxPreorder} add={add} selected={!!selectedPreorder} />
          )}
        </div>
      )}
    </article>
  );
}

export default function StoreCatalog({ products, events, viewer, cart, add, asOf }: {
  products: StoreProduct[];
  events: CommerceEvent[];
  viewer: CommerceViewer | null;
  cart: CartLine[];
  add: SelectLine;
  asOf?: number;
}) {
  const [selectedEventId,setSelectedEventId]=useQueryState("event");
  const [search,setSearch]=useQueryState("q");
  const [category,setCategory]=useQueryState("category");
  const active = products.filter((product) => !product.archived);
  const categories = [...new Set(active.map((product) => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const visible = active.filter((product) =>
    (!category || category === product.category) &&
    `${product.name} ${product.description} ${product.category}`.toLocaleLowerCase("pt-BR").includes(query));

  return (
    <div className="min-w-0 space-y-10">
      <section aria-labelledby="products-title" className="space-y-4">
        <h2 id="products-title" className="text-2xl font-semibold tracking-tight">Produtos</h2>
        {active.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
            <CommerceInput type="search" label="Buscar produto" placeholder="Nome ou descrição"
              value={search} onChange={(event) => setSearch(event.target.value)} />
            <CommerceField label="Categoria">
              <CommerceSelect value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">Todas as categorias</option>
                {categories.map((name) => <option key={name}>{name}</option>)}
              </CommerceSelect>
            </CommerceField>
          </div>
        )}
        {visible.length ? (
          <PaginatedList items={visible} label="Produtos" resetKey={JSON.stringify([search, category])}>{pageItems => <div className="grid items-start gap-4 sm:grid-cols-2">
            {pageItems.map((product) => <ProductCard key={product.id} product={product} cart={cart} add={add} asOf={asOf} />)}
          </div>}</PaginatedList>
        ) : (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            {active.length ? "Nenhum produto corresponde aos filtros." : "Ainda não há produtos publicados."}
          </p>
        )}
      </section>
      <section aria-labelledby="tickets-title" className="space-y-4">
        <h2 id="tickets-title" className="text-2xl font-semibold tracking-tight">Eventos</h2>{selectedEventId&&<Button variant="outline" onClick={()=>setSelectedEventId("")}>Ver todos os eventos</Button>}
        {events.length ? (
          <PaginatedList items={events.filter(item=>!selectedEventId||item.id===selectedEventId)} label="Eventos">{pageItems => <div className="grid gap-4 sm:grid-cols-2">
            {pageItems.map((item) => {
              const allowed = item.admission !== "paid_members" || !!viewer?.churchMember;
              const selected = cart.some((line) => line.kind === "event" && line.eventId === item.id);
              return (
                <article key={item.id} className="relative isolate flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm"><EventDetailsDialog event={item} action={<Button type="button" disabled={!allowed || selected || item.available <= 0} onClick={() => add({kind:"event",eventId:item.id,quantity:1})}>{selected ? "Ingresso no pedido" : "Reservar ingresso"}</Button>} /><CatalogPhoto src={item.imageUrl} alt={item.title} />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold tracking-tight">{item.title}</h3>
                    <Badge variant="secondary">{item.admission === "free" ? "Gratuito" : formatMoney(item.priceCents)}</Badge>
                  </div>
                  {item.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.description}</p>}
                  <div className="flex items-start gap-2 text-sm">
                    <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      <p>{formatActivityDate(item.startAt)}</p>
                      {item.location && <p className="text-muted-foreground">{item.location}</p>}
                    </div>
                  </div>
                  <div className="mt-auto space-y-2"><p className="text-sm font-semibold text-primary">Ver detalhes do evento →</p>
                    {item.admission === "paid_members" && <p className="text-sm text-muted-foreground">Exclusivo para membros verificados da igreja.</p>}
                    {!allowed && (viewer ? <p className="text-sm">Seu vínculo precisa ser verificado. Procure a administração da igreja para acompanhar a verificação.</p> : <Button asChild variant="outline" className="relative z-20"><a href={`/login?next=${encodeURIComponent(`/loja?event=${item.id}`)}`}>Entrar para reservar</a></Button>)}
                    {item.admission !== "free" && <p className="text-sm text-muted-foreground">A reserva fica pendente até a confirmação da equipe.</p>}
                    <p className="text-sm text-muted-foreground">
                      {item.available > 0 ? `${item.available} vaga(s) · Um ingresso por participante` : "Sem vagas disponíveis"}
                    </p>
                    <Button className="relative z-20" type="button" variant="outline" disabled={!allowed || selected || item.available <= 0}
                      onClick={() => add({ kind: "event", eventId: item.id, quantity: 1 })}>
                      <Ticket aria-hidden="true" />
                      {selected ? "Ingresso no pedido" : "Reservar ingresso"}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>}</PaginatedList>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Ainda não há eventos com ingressos disponíveis.</p>}
      </section>
    </div>
  );
}
