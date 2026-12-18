"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight,Church,Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import PaginatedList from "@/components/common/PaginatedList";
import type { ActivitySnapshot,MinistryRecord } from "@/lib/activities/types";
import type { AppSession } from "@/lib/auth/session";
import { canOpenMinistry } from "@/lib/activities/ministry-visibility";
import { ActivityFeedback,useActivityData } from "./ActivityControls";
import { MinistryDetailsForm } from "./MinistryForms";

export default function MinistriesCatalogClient({initialData,session}:{initialData:ActivitySnapshot;session:AppSession}) {
  const {data,busy,feedback,run,refresh}=useActivityData(initialData);
  const [creating,setCreating]=useState(false);
  const router=useRouter();
  const ministries=data.ministries.filter(item=>canOpenMinistry(item,session));
  const canCreate=session.roles.some(role=>role==="admin"||role==="ministries_general_leader");
  const leaders=data.people.filter(person=>person.roles.some(role=>role==="admin"||role==="ministries_general_leader"||role==="ministry_leader"));
  async function create(ministry:Partial<MinistryRecord>){
    const previous=new Set(data.ministries.map(item=>item.id));
    const result=await run("ministry.save",{ministry});
    if(!result) return;
    const saved=result.data.ministries.find(item=>!previous.has(item.id));
    setCreating(false);
    if(saved) router.push(`/portal/ministerios/gestao/${encodeURIComponent(saved.id)}`);
  }
  return <div className="space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{ministries.length} {ministries.length===1?"ministério disponível":"ministérios disponíveis"}</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy} onClick={()=>void refresh()}>Atualizar</Button>{canCreate&&<Button type="button" disabled={busy} onClick={()=>setCreating(current=>!current)}>{creating?"Fechar cadastro":"Novo ministério"}</Button>}</div></div>
    <ActivityFeedback busy={busy} feedback={feedback}/>
    {!!data.pendingMinistries?.length&&<section className="space-y-3" aria-label="Ministérios com liderança pendente"><h2 className="text-lg font-semibold">Aguardando e-mail da liderança</h2><div className="grid gap-4 sm:grid-cols-2">{data.pendingMinistries.map(item=><article key={item.name} className="rounded-xl border bg-card p-4"><h3 className="font-semibold">{item.name}</h3><p className="mt-2 break-words text-sm text-muted-foreground">{item.leaderNames.join(" · ")}</p><p className="mt-2 text-xs text-muted-foreground">Cadastro registrado; ativação pendente de vincular a conta da liderança.</p></article>)}</div></section>}
    {creating&&canCreate&&<MinistryDetailsForm leaders={leaders} isAdmin busy={busy} save={create} cancel={()=>setCreating(false)}/>}
    {!ministries.length?<div className="rounded-2xl border bg-card p-8 text-center"><Church className="mx-auto mb-4 size-9 text-primary"/><h2 className="text-lg font-semibold">Nenhum ministério disponível</h2><p className="mt-2 text-sm text-muted-foreground">Os ministérios sob sua responsabilidade aparecerão aqui.</p></div>:<MinistryCards ministries={ministries}/>}
  </div>;
}

export function MinistryCards({ministries}:{ministries:MinistryRecord[]}) { return (<PaginatedList items={ministries} label="Ministérios">{page=><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{page.map(ministry=><Link key={ministry.id} href={`/portal/ministerios/gestao/${encodeURIComponent(ministry.id)}`} className="group flex min-w-0 flex-col rounded-2xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6"><div className="mb-5 flex items-start justify-between gap-3"><span className="rounded-xl bg-primary/10 p-3 text-primary"><Church className="size-5" aria-hidden="true"/></span>{ministry.archived&&<StatusBadge label="Arquivado"/>}<ArrowUpRight className="size-5 text-muted-foreground group-hover:text-primary" aria-hidden="true"/></div><h2 className="break-words text-xl font-semibold">{ministry.name}</h2><p className="mt-3 text-xs text-muted-foreground">Responsável atual</p><p className="mt-1 break-words text-sm font-medium">{ministry.leaderName}</p>{ministry.description&&<p className="mt-4 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{ministry.description}</p>}<div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6 text-xs"><span className="inline-flex items-center gap-2 text-muted-foreground"><Users className="size-4"/>{ministry.volunteers} integrantes</span><span className="font-semibold text-primary">Abrir ministério</span></div></Link>)}</div>}</PaginatedList>); }
