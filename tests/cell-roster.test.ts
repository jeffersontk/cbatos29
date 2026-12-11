import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run } from "../src/lib/server/db";
import { getCommunitySnapshot as view } from "../src/lib/server/community";

let original: string | undefined;
function person(id: string, roles: AppUserRole[] = ["member_common"], cellId: string | null = "a"): AppSession {
  run("INSERT INTO members(id,name,email,phone,birthday,status,roles,approved,cellId) VALUES(?,?,?,?,?,?,?,1,?)", id,id,`${id}@private.test`,"private-phone","1990-01-01","private-status",JSON.stringify(roles),cellId);
  return { memberId:id,name:id,email:`${id}@private.test`,roles,source:"staff" };
}
beforeEach(() => {
  closeDatabase(); original = process.env.COMMUNITY_DB_PATH; process.env.COMMUNITY_DB_PATH = ":memory:";
  run("INSERT INTO cells(id,name,neighborhood,capacity) VALUES('a','A','Centro',20),('b','B','Outro',20)");
  person("leader",["cell_leader"]); person("partner",["cell_leader"]); person("peer"); person("foreign",["member_common"],"b"); person("archived");
  run("UPDATE cells SET leaderId='leader',coLeaderId='partner' WHERE id='a'");
  run("UPDATE members SET archived=1 WHERE id='archived'");
  run("INSERT INTO family(id,memberId,name,relationship,phone,status,linkedToCell) VALUES('family','peer','Family','Child','secret','secret',1)");
});
afterEach(() => { closeDatabase(); if(original===undefined) delete process.env.COMMUNITY_DB_PATH; else process.env.COMMUNITY_DB_PATH=original; });

test("member portal keeps private member records self-only and exposes minimal current cell roster", () => {
  const session:AppSession={memberId:"peer",name:"peer",email:"peer@private.test",roles:["admin"],source:"staff"};
  const data=view(session,"member");
  assert.deepEqual(data.members.map(m=>m.id),["peer"]);
  assert.deepEqual(data.cellParticipants,[
    {id:"leader",name:"leader",cellId:"a",isLeader:true},
    {id:"partner",name:"partner",cellId:"a",isLeader:true},
    {id:"peer",name:"peer",cellId:"a",isLeader:false},
  ]);
  assert.equal(data.canManageOwnCells,false);
  assert.equal(data.family.length,1);
  assert.equal(JSON.stringify(data.cellParticipants).includes("private"),false);
  assert.equal(JSON.stringify(data.cellParticipants).includes("foreign"),false);
  assert.equal(JSON.stringify(data.cellParticipants).includes("Family"),false);
});

test("leadership capability requires current approved role and actual leader or co-leader assignment", () => {
  const leader:AppSession={memberId:"leader",name:"leader",email:"",roles:["member_common"],source:"staff"};
  const partner={...leader,memberId:"partner"};
  assert.equal(view(leader,"member").canManageOwnCells,true);
  assert.equal(view(partner,"member").canManageOwnCells,true);
  run("UPDATE cells SET archived=1 WHERE id='a'");
  assert.equal(view(leader,"member").canManageOwnCells,false);
  run("UPDATE cells SET archived=0 WHERE id='a'");
  person("unassigned",["cell_leader"],null);
  assert.equal(view({...leader,memberId:"unassigned"},"member").canManageOwnCells,false);
  run("UPDATE members SET roles='[\"member_common\"]' WHERE id='leader'");
  assert.equal(view({...leader,roles:["cell_leader"]},"member").canManageOwnCells,false);
  run("UPDATE members SET approved=0 WHERE id='partner'");
  assert.equal(view(partner,"member").canManageOwnCells,false);
  assert.deepEqual(view(partner,"member").cellParticipants,[]);
});

test("fresh requests reflect transfer, removed assignment, archived cells and archived account", () => {
  const session:AppSession={memberId:"leader",name:"leader",email:"",roles:["cell_leader"],source:"staff"};
  run("UPDATE members SET cellId='b' WHERE id='leader'");
  assert.deepEqual(view(session,"member").cellParticipants?.map(m=>m.id),["foreign","leader"]);
  run("UPDATE cells SET leaderId=NULL WHERE id='a'");
  assert.equal(view(session,"member").canManageOwnCells,false);
  run("UPDATE cells SET archived=1 WHERE id='b'");
  assert.deepEqual(view(session,"member").cellParticipants,[]);
  run("UPDATE members SET cellId=NULL WHERE id='leader'");
  assert.deepEqual(view(session,"member").cellParticipants,[]);
  run("UPDATE members SET archived=1 WHERE id='leader'");
  assert.throws(()=>view(session,"member"),{status:403});
});

test("general and network leaders preserve explicit scope without broadening the personal roster", () => {
  const general=person("general",["cells_general_leader"],null);
  const coordinator=person("coordinator",["network_coordinator"],null);
  run("INSERT INTO cell_networks(id,name,color) VALUES('network','Network','blue')");
  run("UPDATE cells SET networkId='network' WHERE id='b'");
  run("INSERT INTO cell_network_coordinators(networkId,memberId) VALUES('network','coordinator')");
  assert.equal(view(general,"member").canManageOwnCells,true);
  assert.equal(view(coordinator,"member").canManageOwnCells,true);
  assert.deepEqual(view(coordinator,"member").cellParticipants,[]);
  assert.deepEqual(view(coordinator,"member").members.map(m=>m.id),["coordinator"]);
  run("DELETE FROM cell_network_coordinators WHERE memberId='coordinator'");
  assert.equal(view(coordinator,"member").canManageOwnCells,false);
});
