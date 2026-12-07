import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run } from "../src/lib/server/db";
import { executeActivityAction as act, getActivitySnapshot as view } from "../src/lib/server/activities";
let dir: string, admin: AppSession, lead: AppSession, sub: AppSession, person: AppSession, ministryId: string;
function member(id: string, role: AppUserRole): AppSession {
  run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)", id, id, id+"@test.test", JSON.stringify([role]));
  return { memberId:id, name:id, email:id+"@test.test", roles:[role], source:"signup" };
}
beforeEach(() => {
  dir=mkdtempSync(join(tmpdir(),"ministry-schedule-")); process.env.COMMUNITY_DB_PATH=join(dir,"db.sqlite");
  admin=member("admin","admin"); lead=member("lead","ministry_leader"); sub=member("sub","ministry_subleader"); person=member("person","member_common");
  ministryId=act(admin,"ministry.save",{ministry:{name:"Louvor",leaderId:lead.memberId,subLeaderId:sub.memberId,openRoles:["Voz"]}}).data.ministries[0].id;
  act(lead,"volunteer.save",{volunteer:{ministryId,memberId:person.memberId}});
});
afterEach(()=>{closeDatabase();rmSync(dir,{recursive:true,force:true});});
const draft = () => ({ministryId,memberId:person.memberId,role:"Voz",date:"2099-11-29",services:["ebd","morning","afternoon","evening"]});
test("service batch uses Sao Paulo starts and default duration",()=>{
  const slots=act(sub,"assignment.schedule",{assignment:draft()}).data.assignments.sort((a,b)=>a.startAt.localeCompare(b.startAt));
  assert.deepEqual(slots.map(s=>s.startAt),["2099-11-29T12:00:00.000Z","2099-11-29T13:45:00.000Z","2099-11-29T20:00:00.000Z","2099-11-29T22:30:00.000Z"]);
  for(const slot of slots) assert.equal(Date.parse(slot.endAt)-Date.parse(slot.startAt),90*60000);
});
test("last service conflict rolls back earlier batch inserts",()=>{
  act(lead,"assignment.schedule",{assignment:{...draft(),services:["evening"]}});
  assert.throws(()=>act(lead,"assignment.schedule",{assignment:draft()}),/já está escalado/);
  assert.equal(view(lead).assignments.length,1);
});
test("invalid selections, dates, catalog roles and duration never create records",()=>{
  for(const patch of [{services:[]},{services:["ebd","ebd"]},{services:["invalid"]},{date:"2099-02-30"},{date:"2000-01-01"},{role:"Som"},{durationMinutes:14},{durationMinutes:241},{durationMinutes:90.5}])
    assert.throws(()=>act(lead,"assignment.schedule",{assignment:{...draft(),...patch}}));
  assert.equal(view(lead).assignments.length,0);
});
test("role management is leadership only and validates unique trimmed labels",()=>{
  assert.throws(()=>act(sub,"ministry.roles.save",{id:ministryId,roles:["Som"]}));
  for(const roles of [[""],["Voz"," Voz "],["x".repeat(81)],Array.from({length:51},(_,i)=>String(i))])
    assert.throws(()=>act(lead,"ministry.roles.save",{id:ministryId,roles}));
  act(lead,"ministry.roles.save",{id:ministryId,roles:[" Som "]});
  assert.deepEqual(view(lead).ministries[0].openRoles,["Som"]);
});
test("historical role remains editable but changing to an uncatalogued role fails",()=>{
  const slot=act(lead,"assignment.schedule",{assignment:{...draft(),services:["ebd"]}}).data.assignments[0];
  act(admin,"ministry.roles.save",{id:ministryId,roles:["Som"]});
  act(lead,"assignment.save",{assignment:{id:slot.id,notes:"Histórico"}});
  assert.equal(view(lead).assignments[0].role,"Voz");
  assert.throws(()=>act(lead,"assignment.save",{assignment:{id:slot.id,role:"Luz"}}));
});
test("conflicts follow the encounter across ministries and allow overlapping distinct encounters",()=>{
  act(lead,"assignment.schedule",{assignment:{...draft(),services:["ebd"],durationMinutes:240}});
  act(lead,"assignment.schedule",{assignment:{...draft(),services:["morning"]}});
  const other=act(admin,"ministry.save",{ministry:{name:"Outro",leaderId:lead.memberId,openRoles:["Voz"]}}).data.ministries.find(m=>m.name==="Outro")!;
  act(lead,"volunteer.save",{volunteer:{ministryId:other.id,memberId:person.memberId}});
  assert.throws(()=>act(lead,"assignment.schedule",{assignment:{...draft(),ministryId:other.id,services:["ebd"]}}),/já está escalado/);
  act(lead,"assignment.schedule",{assignment:{...draft(),ministryId:other.id,services:["afternoon"]}});
  assert.equal(view(lead).assignments.length,3);
});
test("group scheduling retains scope, active membership and role management boundaries",()=>{
  const groupLead=member("groupLead","member_common");
  act(lead,"volunteer.save",{volunteer:{ministryId,memberId:groupLead.memberId}});
  const group=act(lead,"ministry.group.save",{group:{ministryId,name:"Equipe",leaderId:groupLead.memberId}}).data.ministryGroups![0];
  assert.throws(()=>act(groupLead,"assignment.schedule",{assignment:{...draft(),services:["ebd"]}}));
  assert.throws(()=>act(groupLead,"assignment.schedule",{assignment:{...draft(),groupId:group.id,services:["ebd"]}}));
  act(lead,"ministry.group.member",{groupId:group.id,memberId:person.memberId,active:true});
  act(groupLead,"assignment.schedule",{assignment:{...draft(),groupId:group.id,services:["ebd"]}});
  assert.throws(()=>act(groupLead,"ministry.roles.save",{id:ministryId,roles:["Som"]}));
  act(lead,"volunteer.save",{volunteer:{ministryId,memberId:person.memberId,active:false}});
  assert.throws(()=>act(sub,"assignment.schedule",{assignment:{...draft(),services:["morning"]}}));
});
test("general leadership can save roles and ordinary ministry edits preserve catalog",()=>{
  const general=member("general","ministries_general_leader");
  act(general,"ministry.roles.save",{id:ministryId,roles:["Som"]});
  act(lead,"ministry.save",{ministry:{id:ministryId,name:"Novo nome"}});
  assert.deepEqual(view(lead).ministries[0].openRoles,["Som"]);
  act(lead,"ministry.roles.save",{id:ministryId,roles:[]});
  assert.throws(()=>act(lead,"assignment.schedule",{assignment:{...draft(),services:["ebd"]}}));
  assert.doesNotThrow(()=>act(lead,"assignment.save",{assignment:{ministryId,memberId:person.memberId,role:"Legada",startAt:"2099-11-29T12:00:00Z",endAt:"2099-11-29T13:00:00Z"}}));
});
