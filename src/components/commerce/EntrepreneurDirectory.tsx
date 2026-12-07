"use client";

import PaginatedList from "@/components/common/PaginatedList";

import { useState } from "react";

import { CommerceField, CommerceInput, CommerceSelect } from "@/components/commerce/CommerceControls";
import EnterpriseCard from "@/components/commerce/EnterpriseCard";
import { Button } from "@/components/ui/button";
import type { Enterprise } from "@/lib/commerce/types";

function searchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

function filterOptions(entries: Enterprise[], field: "category" | "neighborhood") {
  return Array.from(new Set(entries.map(entry => entry[field]).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export default function EntrepreneurDirectory({ enterprises, onComments }: { enterprises: Enterprise[]; onComments?: (enterprise:Enterprise)=>void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const published = enterprises.filter(entry => entry.status === "published");
  const terms = searchText(search).trim().split(/\s+/).filter(Boolean);
  const matches = published.filter(entry => {
    if (category && entry.category !== category) return false;
    if (neighborhood && entry.neighborhood !== neighborhood) return false;
    const details = searchText(`${entry.name} ${entry.description} ${entry.category} ${entry.neighborhood}`);
    return terms.every(term => details.includes(term));
  });

  return (
    <section aria-labelledby="business-directory" className="space-y-4">
      <h2 id="business-directory" className="text-2xl font-semibold tracking-tight">Vitrine de negócios</h2>
      {published.length > 0 && (
        <div className="grid items-end gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <CommerceInput label="Buscar negócios" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nome, produto ou serviço" />
          <CommerceField label="Categoria">
            <CommerceSelect value={category} onChange={event => setCategory(event.target.value)}>
              <option value="">Todas as categorias</option>
              {filterOptions(published, "category").map(value => <option key={value}>{value}</option>)}
            </CommerceSelect>
          </CommerceField>
          <CommerceField label="Bairro">
            <CommerceSelect value={neighborhood} onChange={event => setNeighborhood(event.target.value)}>
              <option value="">Todos os bairros</option>
              {filterOptions(published, "neighborhood").map(value => <option key={value}>{value}</option>)}
            </CommerceSelect>
          </CommerceField>
          <Button type="button" variant="outline" disabled={!search && !category && !neighborhood} onClick={() => {
            setSearch("");
            setCategory("");
            setNeighborhood("");
          }}>Limpar filtros</Button>
        </div>
      )}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {!published.length ? "Ainda não há negócios publicados." : !matches.length ? "Nenhum negócio corresponde aos filtros." : `${matches.length} ${matches.length === 1 ? "negócio encontrado" : "negócios encontrados"}`}
      </p>
      {matches.length > 0 && <PaginatedList items={matches} label="Negócios" resetKey={JSON.stringify([search, category, neighborhood])}>{pageItems => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{pageItems.map(entry => <EnterpriseCard key={entry.id} enterprise={entry}>{onComments && <Button type="button" variant="outline" onClick={()=>onComments(entry)}>Comentários</Button>}</EnterpriseCard>)}</div>}</PaginatedList>}
    </section>
  );
}
