import Link from 'next/link';
import {ArrowRight,UsersRound,BookOpen,Church,Ticket,Radio,ShoppingBag,Users} from 'lucide-react';
import {canAccessDashboardPath,type AppSession} from '@/lib/auth/session';

const tasks=[
  {path:'/dashboard/cells',href:'/portal/celulas/gestao',title:'Cuidar das células',description:'Integrantes, encontros e solicitações',icon:UsersRound},
  {path:'/dashboard/ebd',href:'/portal/ebd/gestao',title:'Acompanhar as turmas',description:'Aulas, alunos e chamada',icon:BookOpen},
  {path:'/dashboard/ministries',href:'/portal/ministerios/gestao',title:'Organizar o ministério',description:'Equipe e próximas escalas',icon:Church},
  {path:'/dashboard/events',href:'/portal/eventos/gestao',title:'Preparar os eventos',description:'Eventos sob sua responsabilidade',icon:Ticket},
  {path:'/dashboard/store',href:'/portal/loja/gestao',title:'Atender os pedidos',description:'Reservas, encomendas e retiradas',icon:ShoppingBag},
  {path:'/dashboard/members',href:'/portal/membros',title:'Acompanhar os membros',description:'Cadastros no seu escopo de cuidado',icon:Users},
  {path:'/dashboard/transmission',href:'/portal/administracao/transmissao',title:'Atualizar a transmissão',description:'Culto online e últimas gravações',icon:Radio},
];
export default function PortalResponsibilities({session}:{session:AppSession}){
  const visible=tasks.filter(item=>canAccessDashboardPath(session,item.path));
  if(!visible.length)return null;
  return <section aria-labelledby="portal-responsibilities" className="space-y-3"><h2 id="portal-responsibilities" className="text-lg font-semibold">Suas responsabilidades</h2><div className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">{visible.map(({href,title,description,icon:Icon})=><Link key={href} href={href} className="group flex min-h-24 min-w-0 items-center gap-3 border-b py-4 focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 flex-1"><span className="block text-sm font-medium group-hover:text-primary">{title}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span></span><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></Link>)}</div></section>;
}
