"use client";
import type { ReactNode } from 'react';
import CatalogPhoto from './CatalogPhoto';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatActivityDate } from '@/lib/activities/dates';
import { formatMoney } from '@/lib/commerce/money';

type EventDetails = {title:string;description:string;location:string;startAt:string;endAt:string;imageUrl?:string;admission?:string;priceCents?:number;capacity?:number;available?:number};
export function EventDetailsContent({event,action}:{event:EventDetails;action?:ReactNode}) {
  return <>
    <DialogHeader><DialogTitle className="pr-6 text-2xl">{event.title}</DialogTitle><DialogDescription>Informações do evento · horários de Brasília</DialogDescription></DialogHeader>
    <CatalogPhoto src={event.imageUrl} alt={event.title}/>
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="font-semibold">Início</dt><dd className="text-muted-foreground">{formatActivityDate(event.startAt)}</dd></div>
      <div><dt className="font-semibold">Término</dt><dd className="text-muted-foreground">{formatActivityDate(event.endAt)}</dd></div>
      <div><dt className="font-semibold">Local</dt><dd className="break-words text-muted-foreground">{event.location || 'A confirmar'}</dd></div>
      <div><dt className="font-semibold">Ingresso</dt><dd className="text-muted-foreground">{!event.admission || event.admission==='free' ? 'Gratuito' : formatMoney(event.priceCents ?? 0)}</dd></div>
    </dl>
    <section className="space-y-2"><h3 className="font-semibold">Sobre o evento</h3><p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{event.description || 'Mais informações em breve.'}</p></section>
    {event.admission==='paid_members' && <p className="text-sm text-muted-foreground">Exclusivo para membros verificados da igreja.</p>}
    {event.admission && event.admission!=='free' && <p className="text-sm text-muted-foreground">A reserva fica pendente até a confirmação da equipe. Sem pagamento online.</p>}
    {event.available !== undefined && <p className="text-sm text-muted-foreground">{event.available>0 ? event.available+' vaga(s) disponível(is) · Um ingresso por participante' : 'Sem vagas disponíveis'}</p>}
    {action && <div className="border-t pt-4">{action}</div>}
  </>;
}
export default function EventDetailsDialog({event,action,contentClassName=""}:{event:EventDetails;action?:ReactNode;contentClassName?:string}) {
  return <Dialog><DialogTrigger asChild><button type="button" className="absolute inset-0 z-10 rounded-2xl text-left outline-none transition-shadow hover:ring-2 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label={'Ver detalhes do evento '+event.title}><span className="sr-only">Ver detalhes do evento {event.title}</span></button></DialogTrigger><DialogContent className={`max-h-[90dvh] overflow-y-auto sm:max-w-2xl ${contentClassName}`}><EventDetailsContent event={event} action={action}/></DialogContent></Dialog>;
}
