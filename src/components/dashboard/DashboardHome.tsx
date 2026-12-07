import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, CalendarDays, Church, GraduationCap, House, PanelsTopLeft, ShoppingBag, Ticket, Users } from "lucide-react";
import { canAccessDashboardPath, type AppSession } from "@/lib/auth/session";

const modules = [
  {path:"transmission",title:"Transmissão",description:"Culto online e gravações",icon:PanelsTopLeft},
  {path:"members",title:"Membros",description:"Cadastros e famílias",icon:Users},
  {path:"cells",title:"Células",description:"Grupos e solicitações",icon:House},
  {path:"events",title:"Eventos",description:"Inscrições e participantes",icon:Ticket},
  {path:"store",title:"Loja",description:"Produtos e pedidos",icon:ShoppingBag},
  {path:"ebd",title:"EBD",description:"Turmas e aulas",icon:GraduationCap},
  {path:"ministries",title:"Ministérios",description:"Voluntários e escalas",icon:Church},
];

export default function DashboardHome({session,people,pendingOrders,pendingCells}:{session:AppSession;people:number;pendingOrders:number;pendingCells:number}) {
  const metrics = [
    {path:"members",label:"Pessoas cadastradas",value:people},
    {path:"store",label:"Pedidos a confirmar",value:pendingOrders},
    {path:"cells",label:"Solicitações de célula",value:pendingCells},
  ].filter(metric=>canAccessDashboardPath(session,`/dashboard/${metric.path}`));
  const secondary = [
    ...(session.roles.includes("admin")?[{path:"transmission",title:"Transmissão",icon:PanelsTopLeft}]:[]),
    {path:"landing",title:"Personalizar site",icon:PanelsTopLeft},
    {path:"calendar",title:"Agenda da igreja",icon:CalendarDays},
    {path:"entrepreneurs",title:"Empreendedores",icon:BriefcaseBusiness},
  ].filter(item=>canAccessDashboardPath(session,`/dashboard/${item.path}`));
  return <div className="space-y-6 sm:space-y-8">
    <header className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Visão geral</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">Acesse as áreas de trabalho e acompanhe as pendências.</p>
    </header>
    {metrics.length>0 && <section aria-label="Resumo da gestão" className="flex divide-x rounded-2xl border bg-card shadow-sm">
      {metrics.map(metric=><Link key={metric.path} href={`/dashboard/${metric.path}`} aria-label={`${metric.label}: ${metric.value}`}
        className="group flex min-w-0 flex-1 flex-col gap-2 px-3 py-4 transition-colors first:rounded-l-2xl last:rounded-r-2xl hover:bg-muted/60 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5 sm:py-5">
        <span className="text-3xl font-semibold leading-none tabular-nums tracking-tight sm:text-4xl">{metric.value}</span>
        <span className="max-w-[10rem] text-xs font-medium leading-snug text-muted-foreground group-hover:text-foreground sm:text-sm">{metric.label}</span>
      </Link>)}
    </section>}
    <section aria-labelledby="main-modules" className="space-y-3">
      <h2 id="main-modules" className="text-base font-semibold">Áreas de trabalho</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        {modules.filter(module=>canAccessDashboardPath(session,`/dashboard/${module.path}`) && (module.path!=="transmission" || !session.roles.includes("admin"))).map(({path,title,description,icon:Icon})=><Link key={path} data-module={path} href={`/dashboard/${path}`}
          className="group flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
          <div className="flex items-center justify-between gap-2"><span className="rounded-xl bg-primary/10 p-2 text-primary"><Icon className="size-5" aria-hidden="true"/></span><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true"/></div>
          <div className="min-w-0 space-y-1"><h3 className="break-words text-sm font-semibold sm:text-base">{title}</h3><p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{description}</p></div>
        </Link>)}
      </div>
    </section>
    {secondary.length>0 && <nav aria-label="Outros acessos" className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-3">
      {secondary.map(({path,title,icon:Icon})=><Link key={path} href={`/dashboard/${path}`} className="flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-4" aria-hidden="true"/>{title}<ArrowRight className="size-3.5" aria-hidden="true"/></Link>)}
    </nav>}
  </div>;
}
