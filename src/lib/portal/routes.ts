/** URL compatibility only. Authorization remains in auth/session and the APIs. */
export const portalRoutes = [
  ['/member', '/portal', 'home'],
  ['/member/celulas', '/portal/celulas', 'cells'],
  ['/member/eventos', '/portal/eventos', 'events'],
  ['/member/ebd', '/portal/ebd', 'ebd'],
  ['/member/agenda', '/portal/agenda', 'calendar'],
  ['/member/participacao', '/portal/ministerios', 'ministries'],
  ['/member/escalas', '/portal/escalas', 'serving'],
  ['/member/perfil', '/portal/conta', 'account'],
  ['/member/pedidos', '/portal/pedidos', 'orders'],
  ['/empreendedores/meus-negocios', '/portal/negocios', 'business'],
  ['/dashboard/cells', '/portal/celulas/gestao', 'cells'],
  ['/dashboard/ebd', '/portal/ebd/gestao', 'ebd'],
  ['/dashboard/events', '/portal/eventos/gestao', 'events'],
  ['/dashboard/ministries', '/portal/ministerios/gestao', 'ministries'],
  ['/dashboard/calendar', '/portal/agenda/gestao', 'calendar'],
  ['/dashboard/members', '/portal/membros', 'members'],
  ['/dashboard/store', '/portal/loja/gestao', 'store'],
  ['/dashboard/entrepreneurs', '/portal/empreendedores/gestao', 'entrepreneurs'],
  ['/dashboard/landing', '/portal/administracao/site', 'settings'],
  ['/dashboard/transmission', '/portal/administracao/transmissao', 'broadcast'],
  ['/dashboard/finance', '/portal/administracao/financeiro', 'finance'],
  ['/dashboard/communication', '/portal/administracao/comunicacao', 'communication'],
] as const;

export function toPortalHref(href: string): string {
  const boundary = href.search(/[?#]/);
  const path = (boundary < 0 ? href : href.slice(0, boundary)).replace(/\/$/, '') || '/';
  const suffix = boundary < 0 ? '' : href.slice(boundary);
  if (path === '/dashboard') return '/portal' + suffix;
  const match = [...portalRoutes].sort((a,b)=>b[0].length-a[0].length)
    .find(([source])=>path===source || (['/member/ebd','/dashboard/ministries'].includes(source)&&path.startsWith(source+'/')));
  return match ? match[1] + path.slice(match[0].length) + suffix : href;
}

export function resolvePortalRoute(pathname: string): {source: string; module: string} | null {
  const path = pathname.split(/[?#]/)[0].replace(/\/$/, '');
  const exact = portalRoutes.find(([,target])=>target===path);
  if (exact) return {source:exact[0],module:exact[2]};
  for (const [source,target,module] of portalRoutes) {
    if (!['/member/ebd','/dashboard/ministries'].includes(source) || !path.startsWith(target+'/')) continue;
    const id = path.slice(target.length+1);
    if (id && id!=='gestao' && !id.includes('/') && !/[\\\x00-\x20]/.test(id)) return {source:source+'/'+id,module};
  }
  return null;
}
