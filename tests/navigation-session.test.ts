import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {siteNavigation} from "../src/lib/navigation";
import type {AppSession} from "../src/lib/auth/session";
import NavigationClient from "../src/components/NavigationClient";

test("public navigation recognizes signed-in members without offering another login",()=>{
  const html=renderToStaticMarkup(createElement(NavigationClient,{authenticated:true}));
  assert.match(html,/Minha conta/);
  assert.match(html,/Explorar/);
  assert.doesNotMatch(html,/href="\/login"/);
  assert.ok(siteNavigation(null,true).groups.flatMap(group=>group.items).some(item=>item.href==="/member/perfil"));
});
test("guest navigation keeps storefront accessible and offers login",()=>{
  const html=renderToStaticMarkup(createElement(NavigationClient,{}));
  assert.match(html,/Explorar/);
  assert.ok(siteNavigation(null).groups.flatMap(group=>group.items).some(item=>item.href==="/loja"));
  assert.match(html,/href="\/login"/);
});


test("navigation is independent of the current page and management links respect permissions",()=>{
 const session:AppSession={memberId:"person",name:"Pessoa",email:"p@test.test",source:"signup",roles:["member_common"]};
 const common=siteNavigation(session);
 assert.deepEqual(common.groups.map(group=>group.label),["Explorar","Minha conta"]);
 assert.equal(common.links.find(item=>item.label==="Home")!.href,"/#home");
 assert.equal(common.groups.flatMap(group=>group.items).filter(item=>item.href==="/member").length,1);
 const admin=siteNavigation({...session,roles:["admin"]});
 assert.ok(admin.groups.find(group=>group.label==="Gestão")!.items.some(item=>item.href==="/dashboard/landing"));
 const leader=siteNavigation({...session,roles:["ministry_leader"]});
 assert.ok(leader.groups.find(group=>group.label==="Gestão")!.items.some(item=>item.href==="/dashboard/ministries"));
 assert.ok(!leader.groups.flatMap(group=>group.items).some(item=>item.href==="/dashboard/landing"));
});

test("member navigation offers personal modules and cell leaders only see cell management",()=>{
 const base:AppSession={memberId:"person",name:"Pessoa",email:"p@test.test",source:"signup",roles:["member_common"]};
 for(const roles of [["member_common"],["cell_leader"],["cell_leader","member_common"]] as AppSession["roles"][]){
 const navigation=siteNavigation({...base,roles});const account=navigation.groups.find(group=>group.label==="Minha conta")!.items;
 for(const href of ["/member/celulas","/member#member-ebd","/member#member-events","/calendar"])assert.ok(account.some(item=>item.href===href),href);
 assert.deepEqual(navigation.groups.find(group=>group.label==="Gestão")?.items.map(item=>item.href)??[],roles.includes("cell_leader")?["/dashboard/cells"]:[]);
 }
});
