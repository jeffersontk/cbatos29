import assert from 'node:assert/strict';
import test from 'node:test';
import {toPortalHref, resolvePortalRoute} from '../src/lib/portal/routes';
import {portalNavigation, portalModuleTabs} from '../src/lib/portal/navigation';
import {getDefaultRedirectForSession, type AppSession} from '../src/lib/auth/session';

const member: AppSession={memberId:'p',name:'Pessoa',email:'p@example.test',source:'signup',roles:['member_common']};
test('one portal entry for every role and safe canonical links preserve context',()=>{
  for(const roles of [['member_common'],['admin'],['cell_leader','ebd_teacher']] as AppSession['roles'][])
    assert.equal(getDefaultRedirectForSession({...member,roles}),'/portal');
  assert.equal(toPortalHref('/member'),'/portal');
  assert.equal(toPortalHref('/member/ebd/class-1?lesson=x#attendance'),'/portal/ebd/class-1?lesson=x#attendance');
  assert.equal(toPortalHref('/dashboard/cells?cell=abc'),'/portal/celulas/gestao?cell=abc');
  assert.equal(toPortalHref('/dashboard/ministries/id?assignment=a'),'/portal/ministerios/gestao/id?assignment=a');
  assert.equal(toPortalHref('/loja?event=e'),'/loja?event=e');
  assert.equal(resolvePortalRoute('/portal/ebd/gestao')?.source,'/dashboard/ebd');
  assert.equal(resolvePortalRoute('/portal/ebd/id')?.source,'/member/ebd/id');
  assert.equal(resolvePortalRoute('/portal/ebd/gestao/escape'),null);
  assert.equal(resolvePortalRoute('/portal/unknown'),null);
});
test('single module menu and local management tabs preserve cumulative permissions',()=>{
  const common=portalNavigation(member).flatMap(group=>group.items);
  assert.deepEqual(common.filter(item=>item.key==='cells').map(item=>item.href),['/portal/celulas']);
  assert.ok(!common.some(item=>item.key==='members'||item.key==='settings'));
  assert.deepEqual(portalModuleTabs(member,'cells').map(item=>item.href),['/portal/celulas']);
  const leader={...member,roles:['cell_leader','ebd_teacher'] as AppSession['roles']};
  for(const key of ['cells','ebd'])assert.equal(portalModuleTabs(leader,key).length,2);
  assert.equal(portalModuleTabs(leader,'events').length,2);
  assert.equal(portalModuleTabs(leader,'ministries').length,1);
  assert.equal(new Set(portalNavigation(leader).flatMap(group=>group.items).map(item=>item.key)).size,portalNavigation(leader).flatMap(group=>group.items).length);
  assert.ok(!portalNavigation(leader).flatMap(group=>group.items).some(item=>item.key==='members'));
});
