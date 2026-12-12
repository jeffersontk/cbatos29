import assert from "node:assert/strict";
import { test } from "node:test";
import { canOpenMinistry } from "../src/lib/activities/ministry-visibility";
import type { MinistryRecord } from "../src/lib/activities/types";
import type { AppSession } from "../src/lib/auth/session";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MinistryCards } from "../src/components/activities/MinistriesCatalogClient";

test("ministry detail access respects authoritative scope instead of selecting another ministry",()=>{
  const session:AppSession={memberId:"leader",name:"Leader",email:"leader@example.test",roles:["ministry_leader"],source:"staff"};
  const ministry:MinistryRecord={id:"ministry",name:"Ministério",description:"",leaderId:"leader",leaderName:"Leader",openRoles:[],archived:false,volunteers:1,canManagePeople:false,canManageSchedule:false,canManageSettings:false};
  assert.equal(canOpenMinistry(ministry,session),false);
  assert.equal(canOpenMinistry({...ministry,canManageSchedule:true},session),true);
  assert.equal(canOpenMinistry({...ministry,archived:true},{...session,roles:["admin"]}),true);
  assert.equal(canOpenMinistry(ministry,{...session,roles:["ministries_general_leader"]}),true);
});

test("ministry cards expose the current leader and a stable individual detail link",()=>{
  const html=renderToStaticMarkup(createElement(MinistryCards,{ministries:[{id:"genesis",name:"Gênesis",description:"Mídia",leaderId:"leader",leaderName:"Responsável atual",openRoles:["Câmera"],archived:false,volunteers:5}]}));
  assert.match(html,/href="\/portal\/ministerios\/gestao\/genesis"/);
  assert.match(html,/Responsável atual/);
  assert.match(html,/Gênesis/);
  assert.match(html,/5 integrantes/);
  assert.doesNotMatch(html,/<select/);
});
