import assert from "node:assert/strict";
import { test,beforeEach,afterEach } from "node:test";
import { createSession,resolveSession } from "../src/lib/server/auth";
import { closeDatabase,run } from "../src/lib/server/db";
import { getLandingDocument,saveLanding,getBroadcastDocument,saveBroadcast } from "../src/lib/server/landing";
import { landingDefaults } from "../src/lib/landing/defaults";
import { canAccessDashboardPath } from "../src/lib/auth/session";

let original:string|undefined,adminToken:string,operatorToken:string;
beforeEach(()=>{
  closeDatabase();original=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
  for(const id of ["admin","leader","operator","other"]) run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",id,id,`${id}@example.test`,JSON.stringify([id==="admin"?"admin":id==="leader"?"ministry_leader":"member_common"]));
  run("INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES('genesis','Gênesis','Mídia','leader','[]'),('other-ministry','Outro','','leader','[]')");
  run("INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES('v','genesis','operator','Operador',1),('o','other-ministry','other','Transmissão',1)");
  run("INSERT INTO ministry_groups(id,ministryId,name,leaderId,archived) VALUES('broadcast','genesis','Transmissão','leader',0),('unrelated','other-ministry','Transmissão','leader',0)");
  run("INSERT INTO ministry_group_members(groupId,memberId) VALUES('broadcast','operator'),('unrelated','other')");
  adminToken=createSession("admin");operatorToken=createSession("operator");
  saveLanding(adminToken,{revision:0,settings:{...landingDefaults,broadcastGroupId:"broadcast"}});
});
afterEach(()=>{closeDatabase();if(original===undefined) delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;});

test("broadcast access follows the selected active subgroup, without access to site settings",()=>{
  const session=resolveSession(operatorToken)!;
  assert.equal(session.canManageBroadcast,true);
  assert.equal(canAccessDashboardPath(session,"/dashboard/transmission"),true);
  assert.equal(canAccessDashboardPath(session,"/dashboard/landing"),false);
  assert.equal(canAccessDashboardPath(session,"/dashboard/members"),false);
  assert.throws(()=>getBroadcastDocument(createSession("other")),{status:403});
  assert.throws(()=>getBroadcastDocument(),{status:401});
  const document=getBroadcastDocument(operatorToken);
  assert.deepEqual(Object.keys(document.settings).sort(),["watchArchive","watchDescription","watchTitle","watchUrl"]);
});

test("transmission publishes only allowed fields and rejects stale updates and privilege injection",()=>{
  const before=getLandingDocument();
  const patch={...getBroadcastDocument(operatorToken).settings,watchTitle:"Culto de domingo",watchUrl:"https://youtu.be/abcdefghijk"};
  const saved=saveBroadcast(operatorToken,{revision:before.revision,settings:patch});
  assert.equal(saved.settings.watchTitle,patch.watchTitle);
  assert.equal(getLandingDocument().settings.pixKey,before.settings.pixKey);
  assert.equal(getLandingDocument().settings.broadcastGroupId,"broadcast");
  assert.throws(()=>saveBroadcast(operatorToken,{revision:before.revision,settings:patch}),{status:409});
  assert.throws(()=>saveBroadcast(operatorToken,{revision:saved.revision,settings:{...patch,pixKey:"injected"}}),{status:400});
  assert.throws(()=>saveBroadcast(operatorToken,{revision:saved.revision,settings:patch,broadcastGroupId:"unrelated"}),{status:400});
  assert.throws(()=>saveLanding(operatorToken,{revision:saved.revision,settings:before.settings}),{status:403});
});

test("removing subgroup membership or deactivating ministry or volunteer revokes live credentials",()=>{
  run("DELETE FROM ministry_group_members WHERE groupId='broadcast' AND memberId='operator'");
  assert.throws(()=>getBroadcastDocument(operatorToken),{status:403});
  run("INSERT INTO ministry_group_members(groupId,memberId) VALUES('broadcast','operator')");
  run("UPDATE ministry_volunteers SET active=0 WHERE id='v'");
  assert.throws(()=>getBroadcastDocument(operatorToken),{status:403});
  run("UPDATE ministry_volunteers SET active=1 WHERE id='v'");
  run("UPDATE ministry_groups SET archived=1 WHERE id='broadcast'");
  assert.throws(()=>getBroadcastDocument(operatorToken),{status:403});
  run("UPDATE ministry_groups SET archived=0 WHERE id='broadcast'");
  run("UPDATE act_ministries SET archived=1 WHERE id='genesis'");
  assert.throws(()=>getBroadcastDocument(operatorToken),{status:403});
});
