"use client";
import Link from "next/link";
import {useQueryState} from "@/hooks/useQueryState";
import {filterOnboardingOptions} from "@/lib/community/onboarding";
import PaginatedList from "./common/PaginatedList";
import {Button} from "./ui/button";
export type DirectoryItem={id:string;name:string;description:string;neighborhood:string;leaders:string;detail:string;href:string};
export default function PublicDirectory({title,description,items}:{title:string;description:string;items:DirectoryItem[]}){
 const [query,setQuery]=useQueryState('q'); const filtered=filterOnboardingOptions(items,query);
 return <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 pt-28"><h1 className="text-3xl font-semibold">{title}</h1><p className="text-muted-foreground">{description}</p><label className="block max-w-xl space-y-2">Buscar por nome, local ou responsável<input type="search" value={query} onChange={event=>setQuery(event.target.value)} className="min-h-11 w-full rounded-lg border bg-background px-3"/></label><p role="status">{filtered.length} resultado(s)</p><PaginatedList items={filtered} label={title} resetKey={query}>{rows=><div className="grid gap-4 md:grid-cols-2">{rows.map(item=><article key={item.id} className="min-w-0 space-y-3 rounded-xl border bg-card p-5"><h2 className="break-words text-xl font-semibold">{item.name}</h2><p>{item.neighborhood}</p><p className="text-sm text-muted-foreground">{item.description}</p><p className="text-sm">{item.leaders}</p><p className="text-sm">{item.detail}</p><Button asChild><Link href={item.href}>Conhecer e participar</Link></Button></article>)}</div>}</PaginatedList>{!filtered.length&&<p>Nenhuma opção encontrada. Tente outro nome ou local.</p>}</main>;
}
