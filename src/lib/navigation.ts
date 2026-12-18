import { type AppSession } from "./auth/session";

export type NavigationLink = {href:string;label:string};
export function siteNavigation(session:AppSession|null, authenticated=Boolean(session), showDonation=true) {
  const links:NavigationLink[] = [
    {href:"/#home",label:"Home"}, {href:"/#eventos",label:"Eventos"},
    {href:"/assistir",label:"Assistir online"}, {href:"/sobre",label:"Sobre"},
    ...(showDonation ? [{href:"/#doacao",label:"Doação"}] : []),
  ];
  const groups = [{label:"Explorar",items:[{href:"/calendar",label:"Agenda da igreja"},{href:"/loja",label:"Loja e eventos"},{href:"/empreendedores",label:"Vitrine de negócios"},{href:"/instalar",label:"Instalar aplicativo"}]}];
  if (authenticated) {
    groups.push({label:"Minha conta",items:[{href:"/portal",label:"Meu portal"},{href:"/portal/conta",label:"Perfil e família"}]});
  }
  return {links,groups,logout:authenticated};
}
