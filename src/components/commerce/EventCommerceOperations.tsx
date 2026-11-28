"use client";

import PaginatedList from "@/components/common/PaginatedList";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { CommerceFeedback, CommerceInput, useCommerceData } from "./CommerceControls";
import type { CommerceSnapshot } from "@/lib/commerce/types";

export default function EventCommerceOperations({ initialData,eventId }: {initialData:CommerceSnapshot;eventId:string}) {
  const manager=useCommerceData(initialData);
  const [code,setCode]=useState("");
  const tickets=manager.data.tickets.filter(ticket=>ticket.eventId===eventId);
  async function checkin(event:FormEvent<HTMLFormElement>){event.preventDefault();if(await manager.run("ticket.checkin",{eventId,code}))setCode("");}
  return <section className="space-y-3 border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Participações da loja</h3><Button variant="outline" size="sm" disabled={manager.busy} onClick={()=>void manager.refresh()}>Atualizar reservas</Button></div><p className="text-xs text-muted-foreground">Bilhetes reservados aguardam validação manual do pedido. O check-in aceita somente confirmações válidas na janela do evento.</p><CommerceFeedback busy={manager.busy} feedback={manager.feedback}/><form onSubmit={event=>void checkin(event)} className="flex flex-wrap items-end gap-2"><CommerceInput label="Código da participação na loja" value={code} onChange={event=>setCode(event.target.value)} maxLength={100} required/><Button size="sm" disabled={manager.busy}>Registrar entrada</Button></form>{!tickets.length&&<p className="text-sm text-muted-foreground">Nenhuma participação solicitada pela loja.</p>}<PaginatedList items={tickets} label="Participações da loja" resetKey={eventId}>{pageItems => <ul className="space-y-2">{pageItems.map(ticket=><li key={ticket.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"><span>{ticket.participantName}</span><StatusBadge label={ticket.checkedInAt?"Entrada registrada":ticket.status==="reserved"?"Reserva pendente":ticket.status==="confirmed"?"Confirmada":"Cancelada"} tone={ticket.status==="confirmed"?"success":"neutral"}/></li>)}</ul>}</PaginatedList></section>;
}
