"use client";
import {useQueryState} from "@/hooks/useQueryState";
import CatalogShelf from "./CatalogShelf";
import EventDetailsDialog from "./EventDetailsDialog";
import CatalogPhoto from "@/components/commerce/CatalogPhoto";

import PaginatedList from "@/components/common/PaginatedList";

import { useRef, useState, type FormEvent } from "react";
import { CalendarDays, Package, Ticket, ArrowUpRight, ShoppingBag } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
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
  const [open,setOpen]=useState(false);
  const stock = Math.min(product.stock, 100000);
  const selectedStock = cart.find((line) => line.kind === "product" && line.productId === product.id && line.mode === "stock");
  const selectedPreorder = cart.find((line) => line.kind === "product" && line.productId === product.id && line.mode === "preorder");

  return (
    <Dialog open={open} onOpenChange={setOpen}><article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
      <DialogTrigger asChild><button type="button" aria-label={`Ver produto ${product.name}`} className="block w-full overflow-hidden bg-muted/40 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {product.imageUrl?.startsWith('/demo/')?<CatalogPhoto src={product.imageUrl} alt={product.name}/>:<span className="flex aspect-video items-center justify-center bg-gradient-to-br from-primary/5 to-primary/15"><Package className="size-16 text-primary/50" aria-hidden="true"/></span>}
      </button></DialogTrigger>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5"><p className="text-xs text-muted-foreground">{product.category||'Loja Atos 29'}</p><h3 className="break-words text-lg font-semibold leading-snug">{product.name}</h3><p className="text-2xl font-bold tabular-nums">{formatMoney(product.priceCents)}</p><p className="text-sm text-muted-foreground">{stock>0?'Disponível para retirada':product.preorderEnabled?'Consulte as encomendas':'Indisponível no momento'}</p>
      {(selectedStock||selectedPreorder)&&<p className="text-sm font-medium text-primary">No carrinho · {(selectedStock?.quantity??0)+(selectedPreorder?.quantity??0)} un.</p>}
      <DialogTrigger asChild><Button variant="outline" className="mt-auto w-full gap-2">Ver produto<ArrowUpRight className="size-4" aria-hidden="true"/></Button></DialogTrigger></div>
      </article><DialogContent className="storefront-surface max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-xl"><DialogHeader><DialogTitle className="pr-7 text-2xl">{product.name}</DialogTitle><DialogDescription>Escolha a quantidade e a forma de retirada.</DialogDescription></DialogHeader><ProductPurchaseDetails product={product} cart={cart} add={line=>{add(line);setOpen(false);}} asOf={asOf}/></DialogContent></Dialog>
  );
}

export function ProductPurchaseDetails({product,cart,add,asOf}:{product:StoreProduct;cart:CartLine[];add:SelectLine;asOf?:number}) {
  const stock=Math.min(product.stock,100000);
  const capacity=Math.max(0,product.preorderCapacity-product.preorderReserved);
  const maxPreorder=Math.min(product.preorderMaxQty,capacity,100000);
  const closed=product.preorderDeadline!==null&&asOf!==undefined&&Date.parse(product.preorderDeadline)<=asOf;
  const selectedStock=cart.find(line=>line.kind==='product'&&line.productId===product.id&&line.mode==='stock');
  const selectedPreorder=cart.find(line=>line.kind==='product'&&line.productId===product.id&&line.mode==='preorder');
  return <div className="flex min-w-0 flex-col">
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
    </div>;
}

function EventCard({item,viewer,cart,add}:{item:CommerceEvent;viewer:CommerceViewer|null;cart:CartLine[];add:SelectLine}) {
  const allowed=item.admission!=="paid_members"||!!viewer?.churchMember;
  const selected=cart.some(line=>line.kind==='event'&&line.eventId===item.id);
  const action=<Button type="button" className="relative z-20 w-full" variant="outline" disabled={!allowed||selected||item.available<=0} onClick={()=>add({kind:'event',eventId:item.id,quantity:1})}><Ticket className="size-4" aria-hidden="true"/>{selected?'No carrinho':item.available<=0?'Esgotado':'Reservar ingresso'}</Button>;
  return <article className="relative isolate flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
    <EventDetailsDialog event={item} action={action} contentClassName="storefront-surface"/>
    {item.imageUrl?.startsWith('/demo/')?<CatalogPhoto src={item.imageUrl} alt={item.title}/>:<div className="flex aspect-video items-center justify-center bg-primary/10"><CalendarDays className="size-12 text-primary/50" aria-hidden="true"/></div>}
    <div className="flex flex-1 flex-col gap-2 p-4"><p className="text-xs font-medium text-primary">Evento {item.admission==='paid_members'?'· Para membros':''}</p><h3 className="line-clamp-2 break-words text-lg font-semibold leading-snug">{item.title}</h3>
      <p className="text-2xl font-bold tabular-nums">{item.admission==='free'?'Gratuito':formatMoney(item.priceCents)}</p>
      <p className="text-xs text-muted-foreground">{formatActivityDate(item.startAt)}</p>
      <div className="mt-auto pt-2">{!allowed&&!viewer?<Button asChild variant="outline" className="relative z-20 w-full"><a href={`/login?next=${encodeURIComponent(`/loja?event=${item.id}`)}`}>Entrar para reservar</a></Button>:action}
      {!allowed&&viewer&&<p className="mt-2 text-xs text-muted-foreground">Vínculo de membro ainda não verificado.</p>}</div>
    </div>
  </article>;
}

export default function StoreCatalog({products,events,viewer,cart,add,asOf,filtersOpen=false,onFiltersOpen}:{
  products:StoreProduct[];events:CommerceEvent[];viewer:CommerceViewer|null;cart:CartLine[];add:SelectLine;asOf?:number;filtersOpen?:boolean;onFiltersOpen?:(open:boolean)=>void;
}) {
  const [selectedEventId,setSelectedEventId]=useQueryState("event");
  const [search,setSearch]=useQueryState("q");
  const [category,setCategory]=useQueryState("category");
  const [sort,setSort]=useQueryState("sort","name");
  const [catalog,setCatalog]=useQueryState("catalog");
  const top=useRef<HTMLDivElement>(null);
  const mode=selectedEventId?'events':catalog==='events'?'events':catalog==='products'?'products':'all';
  const active=products.filter(product=>!product.archived);
  const categories=[...new Set(active.map(product=>product.category||'Outros'))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const query=normalize(search.trim());
  const filtered=active.filter(product=>(!category||category===(product.category||'Outros'))&&normalize(`${product.name} ${product.description} ${product.category}`).includes(query))
    .sort((a,b)=>sort==='price-asc'?a.priceCents-b.priceCents:sort==='price-desc'?b.priceCents-a.priceCents:a.name.localeCompare(b.name,'pt-BR'));
  const eventList=events.filter(item=>(!selectedEventId||item.id===selectedEventId)&&(!query||normalize(`${item.title} ${item.description} ${item.location}`).includes(query))).sort((a,b)=>a.startAt.localeCompare(b.startAt));
  const browsing=!query&&!category&&!selectedEventId&&mode==='all'&&sort==='name';
  const productCard=(product:StoreProduct)=><ProductCard key={product.id} product={product} cart={cart} add={add} asOf={asOf}/>;
  const eventCard=(event:CommerceEvent)=><EventCard key={event.id} item={event} viewer={viewer} cart={cart} add={add}/>;
  function returnToTop(){requestAnimationFrame(()=>{top.current?.focus({preventScroll:true});top.current?.scrollIntoView({block:'start',behavior:'instant'});});}
  function viewCategory(name:string){setCategory(name);setCatalog('products');setSelectedEventId('');onFiltersOpen?.(false);returnToTop();}
  function viewEvents(){setCatalog('events');onFiltersOpen?.(false);returnToTop();}
  function reset(){setSearch('');setCategory('');setCatalog('');setSelectedEventId('');setSort('name');returnToTop();}
  const featured=[...eventList.slice(0,1).map(eventCard),...active.filter(product=>product.stock>0||product.preorderEnabled).slice(0,3).map(productCard)];
  return <div ref={top} tabIndex={-1} className="min-w-0 scroll-mt-36 space-y-6 outline-none sm:space-y-8">
    {filtersOpen&&<section aria-label="Buscar na loja" className="space-y-3 rounded-xl border bg-card p-3 sm:p-4">
      <CommerceInput type="search" label="O que você procura?" placeholder="Buscar produtos e eventos…" value={search} onChange={event=>setSearch(event.target.value)}/>
      <div className="grid gap-3 sm:grid-cols-3">
        <CommerceField label="Mostrar"><CommerceSelect value={mode} onChange={event=>{setSelectedEventId('');setCatalog(event.target.value);}}><option value="all">Produtos e ingressos</option><option value="products">Produtos</option><option value="events">Ingressos</option></CommerceSelect></CommerceField>
        <CommerceField label="Categoria"><CommerceSelect value={category} onChange={event=>{setCategory(event.target.value);if(event.target.value)setCatalog('products');}}><option value="">Todas</option>{categories.map(name=><option key={name}>{name}</option>)}</CommerceSelect></CommerceField>
        <CommerceField label="Ordenar produtos"><CommerceSelect value={sort} onChange={event=>setSort(event.target.value)}><option value="name">Nome</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option></CommerceSelect></CommerceField>
      </div>
    </section>}
    {!browsing&&<div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-muted-foreground">{category||search||'Catálogo'}{mode!=='events'?` · ${filtered.length} produto(s)`:''}{mode!=='products'?` · ${eventList.length} ingresso(s)`:''}</p><Button variant="ghost" onClick={reset}>Voltar para a vitrine</Button></div>}
    {browsing?<>
      <CatalogShelf title="Em destaque">{featured}</CatalogShelf>
      {eventList.length>0&&<div id="tickets-title" className="scroll-mt-36"><CatalogShelf title="Eventos e ingressos" onViewAll={viewEvents}>{eventList.slice(0,8).map(eventCard)}</CatalogShelf></div>}
      {categories.map(name=><CatalogShelf key={name} title={name} onViewAll={()=>viewCategory(name)}>{active.filter(product=>(product.category||'Outros')===name).slice(0,8).map(productCard)}</CatalogShelf>)}
      {!active.length&&!events.length&&<div className="rounded-2xl border bg-card px-5 py-12 text-center"><ShoppingBag className="mx-auto mb-4 size-12 text-primary/50" aria-hidden="true"/><h2 className="text-xl font-semibold">Nossa vitrine está sendo preparada</h2><p className="mt-2 text-sm text-muted-foreground">Em breve, produtos e encontros da comunidade estarão aqui.</p></div>}
    </>:<>
      {mode!=='events'&&<section aria-labelledby="products-title" className="space-y-3"><h2 id="products-title" className="text-xl font-semibold">{category||'Produtos'}</h2>{filtered.length?<PaginatedList items={filtered} label="Produtos" resetKey={JSON.stringify([search,category,sort])}>{pageItems=><div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{pageItems.map(productCard)}</div>}</PaginatedList>:<p className="rounded-xl border p-5 text-sm text-muted-foreground">Nenhum produto encontrado. Tente outro nome ou categoria.</p>}</section>}
      {mode!=='products'&&<section id="tickets-title" aria-labelledby="events-title" className="scroll-mt-36 space-y-3"><h2 id="events-title" className="text-xl font-semibold">Eventos e ingressos</h2>{eventList.length?<PaginatedList items={eventList} label="Eventos">{pageItems=><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pageItems.map(eventCard)}</div>}</PaginatedList>:<p className="rounded-xl border p-5 text-sm text-muted-foreground">Nenhum ingresso encontrado para esta busca.</p>}</section>}
    </>}
  </div>;
}
