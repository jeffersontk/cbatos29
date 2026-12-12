import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AppRouterContext} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {PathnameContext} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import PortalShell from '../src/components/portal/PortalShell';
import PortalResponsibilities from '../src/components/portal/PortalResponsibilities';
import type {AppSession} from '../src/lib/auth/session';

const base:AppSession={memberId:'p',name:'Pessoa',email:'p@example.test',source:'signup',roles:['member_common']};
const noop=()=>{};
function render(session:AppSession,path:string){
 return renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:{back:noop,forward:noop,refresh:noop,push:noop,replace:noop,prefetch:noop}},
  createElement(PathnameContext.Provider,{value:path},createElement(PortalShell,{session},createElement('h1',null,'Conteúdo do módulo')))));
}
test('mobile-first shell has one content landmark, four destinations and no switcher',()=>{
 const html=render(base,'/portal/celulas');
 assert.equal((html.match(/<main\b/g)||[]).length,1);
 assert.match(html,/Pular para o conteúdo/);
 assert.match(html,/safe-area-inset-bottom/);
 const bottom=html.match(/<nav aria-label="Navegação principal"[\s\S]*?<\/nav>/)![0];
 assert.equal((bottom.match(/<a\b/g)||[]).length,3);
 assert.match(bottom,/>Mais<\/button>/);
 assert.match(bottom,/aria-haspopup="dialog"/);
 assert.match(bottom,/aria-expanded="false"/);
 assert.doesNotMatch(html,/Trocar de área|\/member|\/dashboard/);
 assert.doesNotMatch(html,/Opções de Células|href="\/portal\/membros"/);
});
test('leader sees local management tabs, with current context on deep links',()=>{
 const leader={...base,roles:['cell_leader','ebd_teacher'] as AppSession['roles']};
 const html=render(leader,'/portal/celulas/gestao');
 assert.match(html,/aria-label="Opções de Células"/);
 assert.match(html,/<a\b(?=[^>]*href="\/portal\/celulas\/gestao")(?=[^>]*aria-current="page")[^>]*>/);
 assert.doesNotMatch(html,/href="\/portal\/membros"|Trocar de área/);
 const tasks=renderToStaticMarkup(createElement(PortalResponsibilities,{session:leader}));
 assert.match(tasks,/Cuidar das células|Acompanhar as turmas/);
 assert.doesNotMatch(tasks,/Acompanhar os membros|Organizar o ministério|Atender os pedidos/);
 assert.equal(renderToStaticMarkup(createElement(PortalResponsibilities,{session:base})), '');
});
