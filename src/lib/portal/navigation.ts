import {canAccessDashboardPath, type AppSession} from '../auth/session';
import {resolvePortalRoute} from './routes';

export type PortalItem={key:string;label:string;href:string};
export type PortalGroup={label:string;items:PortalItem[]};
const modules:PortalItem[]=[
  {key:'home',label:'Início',href:'/portal'},
  {key:'cells',label:'Células',href:'/portal/celulas'},
  {key:'events',label:'Eventos',href:'/portal/eventos'},
  {key:'ebd',label:'EBD',href:'/portal/ebd'},
  {key:'calendar',label:'Agenda',href:'/portal/agenda'},
  {key:'ministries',label:'Ministérios',href:'/portal/ministerios'},
  {key:'serving',label:'Minhas escalas',href:'/portal/escalas'},
];
const responsibilities=[
  {key:'members',label:'Membros',href:'/portal/membros',source:'/dashboard/members'},
  {key:'store',label:'Loja',href:'/portal/loja/gestao',source:'/dashboard/store'},
  {key:'entrepreneurs',label:'Empreendedores',href:'/portal/empreendedores/gestao',source:'/dashboard/entrepreneurs'},
  {key:'settings',label:'Personalizar site',href:'/portal/administracao/site',source:'/dashboard/landing'},
  {key:'broadcast',label:'Transmissão',href:'/portal/administracao/transmissao',source:'/dashboard/transmission'},
];
export function portalNavigation(session:AppSession):PortalGroup[]{
  const management=responsibilities.filter(item=>canAccessDashboardPath(session,item.source));
  return [{label:'Comunidade',items:modules},...(management.length?[{label:'Administração',items:management}]:[]),
    {label:'Minha conta',items:[{key:'account',label:'Perfil e família',href:'/portal/conta'},{key:'orders',label:'Pedidos e ingressos',href:'/portal/pedidos'},{key:'business',label:'Meus negócios',href:'/portal/negocios'}]}];
}
const tabs:Record<string,{personal:PortalItem;management:PortalItem;source:string}>={
  cells:{personal:{key:'personal',label:'Minha célula',href:'/portal/celulas'},management:{key:'management',label:'Gerenciar',href:'/portal/celulas/gestao'},source:'/dashboard/cells'},
  ebd:{personal:{key:'personal',label:'Minha EBD',href:'/portal/ebd'},management:{key:'management',label:'Gerenciar',href:'/portal/ebd/gestao'},source:'/dashboard/ebd'},
  events:{personal:{key:'personal',label:'Participar',href:'/portal/eventos'},management:{key:'management',label:'Gerenciar',href:'/portal/eventos/gestao'},source:'/dashboard/events'},
  ministries:{personal:{key:'personal',label:'Minha participação',href:'/portal/ministerios'},management:{key:'management',label:'Gerenciar',href:'/portal/ministerios/gestao'},source:'/dashboard/ministries'},
  calendar:{personal:{key:'personal',label:'Minha agenda',href:'/portal/agenda'},management:{key:'management',label:'Agenda da igreja',href:'/portal/agenda/gestao'},source:'/dashboard/calendar'},
};
export function portalModuleTabs(session:AppSession,key:string):PortalItem[]{
  const item=tabs[key];if(!item)return [];
  return [item.personal,...(canAccessDashboardPath(session,item.source)?[item.management]:[])];
}
export function portalActiveKey(path:string){return resolvePortalRoute(path)?.module??'home';}
