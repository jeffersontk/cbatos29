import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {siteNavigation} from '../src/lib/navigation';
import type {AppSession} from '../src/lib/auth/session';
import NavigationClient from '../src/components/NavigationClient';
import {portalNavigation,portalModuleTabs} from '../src/lib/portal/navigation';

const member:AppSession={memberId:'p',name:'Pessoa',email:'p@test.test',source:'signup',roles:['member_common']};
test('public navigation recognizes signed-in members and offers one portal entry',()=>{
 const html=renderToStaticMarkup(createElement(NavigationClient,{authenticated:true}));
 assert.match(html,/Minha conta/);assert.match(html,/Explorar/);assert.doesNotMatch(html,/href="\/login"|Trocar de área|>Gestão</);
 assert.equal(siteNavigation(member).groups.flatMap(group=>group.items).filter(item=>item.href==='/portal').length,1);
});
test('guest navigation keeps storefront accessible and offers login',()=>{
 const html=renderToStaticMarkup(createElement(NavigationClient,{}));
 assert.match(html,/Explorar/);assert.match(html,/href="\/login"/);
 assert.ok(siteNavigation(null).groups.flatMap(group=>group.items).some(item=>item.href==='/loja'));
});
test('public menu does not duplicate modules for administrators or leaders',()=>{
 for(const roles of [['member_common'],['admin'],['ministry_leader']] as AppSession['roles'][]){
 const navigation=siteNavigation({...member,roles});
 assert.deepEqual(navigation.groups.map(group=>group.label),['Explorar','Minha conta']);
 assert.equal(navigation.groups.flatMap(group=>group.items).filter(item=>item.href==='/portal').length,1);
 }
});
test('member and cell-leader share modules, with management available only inside cells',()=>{
 for(const roles of [['member_common'],['cell_leader'],['cell_leader','member_common']] as AppSession['roles'][]){
 const session={...member,roles};const navigation=portalNavigation(session).flatMap(group=>group.items);
 for(const key of ['cells','ebd','events','calendar'])assert.equal(navigation.filter(item=>item.key===key).length,1,key);
 assert.equal(portalModuleTabs(session,'cells').length,roles.includes('cell_leader')?2:1);
 assert.equal(portalModuleTabs(session,'events').length,1);
 assert.ok(!navigation.some(item=>item.key==='members'));
 }
});
