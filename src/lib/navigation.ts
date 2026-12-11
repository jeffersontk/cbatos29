import { canAccessDashboardPath, type AppSession } from "./auth/session";

export type NavigationLink = {href:string;label:string};
export const managementNavigation: NavigationLink[] = [
  {href:"/dashboard",label:"Visão geral"}, {href:"/dashboard/members",label:"Membros"},
  {href:"/dashboard/cells",label:"Células"}, {href:"/dashboard/ministries",label:"Ministérios"},
  {href:"/dashboard/ebd",label:"EBD"}, {href:"/dashboard/events",label:"Eventos"},
  {href:"/dashboard/calendar",label:"Calendário"}, {href:"/dashboard/store",label:"Loja"},
  {href:"/dashboard/entrepreneurs",label:"Empreendedores"}, {href:"/dashboard/transmission",label:"Transmissão"},
  {href:"/dashboard/landing",label:"Personalizar site"}, {href:"/dashboard/finance",label:"Financeiro (em breve)"},
];

export function siteNavigation(session:AppSession|null, authenticated=Boolean(session), showDonation=true, area:"site"|"member"|"management"="site") {
  const management=managementNavigation.filter(item=>canAccessDashboardPath(session,item.href));
  if(authenticated && area!=="site") {
    const switchArea=[{href:"/",label:"Site da igreja"},{href:"/member",label:"Meu portal"},...(management.length?[{href:management[0].href,label:"Gestão"}]:[])].filter(item=>area!=="member"||item.href!=="/member").filter(item=>area!=="management"||item.label!=="Gestão");
    return {links:area==="member"?[{href:"/member/celulas",label:"Células"},{href:"/member/eventos",label:"Eventos"},{href:"/member/ebd",label:"EBD"},{href:"/member/agenda",label:"Minha agenda"}]:[],groups:[...(area==="management"?[{label:"Módulos",items:management}]:[{label:"Minha conta",items:[{href:"/member/perfil",label:"Perfil e família"},{href:"/member/participacao",label:"Minha participação"},{href:"/member/pedidos",label:"Pedidos e ingressos"},{href:"/empreendedores/meus-negocios",label:"Meus negócios"}]}]),{label:"Trocar de área",items:switchArea}],logout:true};
  }
  const links:NavigationLink[] = [
    {href:"/#home",label:"Home"}, {href:"/#eventos",label:"Eventos"},
    {href:"/assistir",label:"Assistir online"}, {href:"/sobre",label:"Sobre"},
    ...(showDonation ? [{href:"/#doacao",label:"Doação"}] : []),
  ];
  const groups = [{label:"Explorar",items:[{href:"/calendar",label:"Agenda da igreja"},{href:"/loja",label:"Loja e eventos"},{href:"/empreendedores",label:"Vitrine de negócios"}]}];
  if (authenticated) {
    groups.push({label:"Minha conta",items:[{href:"/member",label:"Meu portal"},{href:"/member/perfil",label:"Meu perfil e família"},{href:"/member/celulas",label:"Células"},{href:"/member/ebd",label:"EBD"},{href:"/member/eventos",label:"Eventos"},{href:"/member/agenda",label:"Minha agenda"},{href:"/member/pedidos",label:"Meus pedidos e ingressos"},{href:"/empreendedores/meus-negocios",label:"Meus negócios"}]});
    const management = managementNavigation.filter(item=>canAccessDashboardPath(session,item.href));
    if(management.length) groups.push({label:"Gestão",items:management});
  }
  return {links,groups,logout:authenticated};
}
