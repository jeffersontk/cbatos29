import assert from "node:assert/strict";
import {beforeEach,afterEach,test} from "node:test";
import {closeDatabase,one,run} from "../src/lib/server/db";
import {createSession,activeMemberSession} from "../src/lib/server/auth";
import {importCellLeaders} from "../src/lib/server/cell-import";
import {reconcileDirectory} from "../src/lib/server/directory-import";
import {actorFor,findCell,getPublicCells,managedCellIds,snapshot} from "../src/lib/server/records";
import {archiveCell} from "../src/lib/server/cells";
import {saveMember} from "../src/lib/server/members";
import {ministryPeopleManager} from "../src/lib/server/activities/ministry-access";
let token:string,previous:string|undefined;
const count=(table:string)=>one<{n:number}>(`SELECT count(*) n FROM ${table}`)!.n;
const oldRows=()=>{
 const rows=Array.from({length:4},(_,i)=>({name:`Leader ${i}`,email:`leader${i}@test.example`,phone:"",day:"TERÇA-FEIRA",time:"20:30",neighborhood:"Centro"}));
 return [...rows,...rows.slice(0,2).map(r=>({...r,day:"DOMINGO",time:"",neighborhood:""})),{name:"Pastor",email:"pastor@test.example",phone:"",day:"SABADO",time:"",neighborhood:""},{name:"General",email:"general@test.example",phone:"",day:"SABADO",time:"",neighborhood:""}];
};
const input=(dryRun=false)=>({dryRun,cells:oldRows().map((r,i)=>({...r,officialName:i<4?"CÉLULA OFICIAL":i<6?"REDE AMARELA":i===6?"PASTOR PRESIDENTE":"COORDENADOR",postalCode:i<4?"23000000":""})),ministries:[{name:"LOUVOR",profile:"MISTO",leaderName:"Leader 0"},{name:"LOUVOR",profile:"MISTO",leaderName:"Leader 1"},{name:"LOUVOR",profile:"MISTO",leaderName:"Unknown"},{name:"INTERCESSÃO",profile:"MISTO",leaderName:"Unknown"}],leaderEmails:{}});
beforeEach(()=>{
 closeDatabase();previous=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
 run("INSERT INTO members(id,name,email,roles,approved) VALUES('admin','Admin','admin@test.example','[\"admin\"]',1)");token=createSession("admin");
 for(const [id,color] of [["blue","blue"],["yellow","yellow"],["red","red"]])run("INSERT INTO cell_networks VALUES(?,?,?)",id,id,color);
 importCellLeaders(token,{dryRun:false,rows:oldRows()});
});
afterEach(()=>{closeDatabase();if(previous===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=previous;});
test("consolidation preserves participants and requests, all four leaders and history; repeat is safe",()=>{
 const from=one<{id:string}>("SELECT cellId id FROM members WHERE email='leader1@test.example'")!.id;
 run("INSERT INTO members(id,name,email,approved,cellId) VALUES('participant','Participant','participant@test.example',1,?)",from);
 run("INSERT INTO family(id,memberId,name,relationship,phone,status,linkedToCell) VALUES('family','participant','Child','Filho(a)','','Ativo',1)");
 run("INSERT INTO cell_requests VALUES('request','admin',?,'pending','2026-12-18')",from);
 const before=count("cells"),preview=reconcileDirectory(token,input(true));assert.equal(preview.officialCells,1);assert.equal(preview.cellLeaderLinks,4);assert.equal(preview.pendingMinistries,1);assert.equal(count("cells"),before);
 const report=reconcileDirectory(token,input());assert.equal(report.archivedDuplicates,3);assert.equal(report.archivedRoleRecords,4);
 const official=one<{id:string}>("SELECT id FROM cells WHERE name='CÉLULA OFICIAL'")!.id;
 assert.equal(count("cells"),before);assert.equal(count("cell_merge_aliases"),7);assert.equal(one<{n:number}>("SELECT count(*) n FROM cells WHERE archived=0")!.n,1);
 assert.equal(findCell(official).additionalLeaderIds!.length,2);assert.equal(findCell(official).members,5);assert.equal(findCell(official).postalCode,"23000000");assert.equal(getPublicCells().find(c=>c.id===official)?.postalCode,undefined);assert.equal(findCell(official).familyCount,1);
 assert.equal(one<{cellId:string}>("SELECT cellId FROM cell_requests WHERE id='request'")!.cellId,official);
 for(let i=0;i<4;i++){
  const id=one<{id:string}>("SELECT id FROM members WHERE email=?",`leader${i}@test.example`)!.id;
  assert.ok(managedCellIds(actorFor(activeMemberSession(id)!)).includes(official));assert.equal(one<{cellId:string}>("SELECT cellId FROM members WHERE id=?",id)!.cellId,official);
 }
 const roster=snapshot(actorFor(activeMemberSession('participant')!),'member').cellParticipants!;assert.equal(roster.filter(p=>p.isLeader).length,4);
 const admin=actorFor(activeMemberSession('admin')!);const archived=one<{sourceId:string}>("SELECT sourceId FROM cell_merge_aliases WHERE targetId IS NOT NULL")!.sourceId;assert.throws(()=>archiveCell(admin,archived,false));
 const extra=findCell(official).additionalLeaderIds![0];assert.throws(()=>saveMember(admin,{id:extra,roles:["member_common"]}));
 const repeat=reconcileDirectory(token,input());assert.equal(repeat.archivedDuplicates,0);assert.equal(repeat.archivedRoleRecords,0);assert.equal(count("cells"),before);assert.equal(count("act_ministries"),1);
});
test("role rows become coordination, not cells or admins; ministry co-leaders stay scoped and missing accounts pending",()=>{
 reconcileDirectory(token,input());
 assert.equal(count("cell_network_coordinators"),2);assert.equal(count("ministry_import_directory"),2);
 const roles=(email:string)=>JSON.parse(one<{roles:string}>("SELECT roles FROM members WHERE email=?",email)!.roles);
 assert.deepEqual(roles("pastor@test.example"),["member_common"]);assert.ok(roles("general@test.example").includes("cells_general_leader"));assert.ok(!roles("general@test.example").includes("cell_leader"));
 const id=one<{id:string}>("SELECT id FROM members WHERE email='leader1@test.example'")!.id;
 const ministry=one<{id:string;leaderId:string;archived:boolean}>("SELECT id,leaderId,archived FROM act_ministries")!;
 const actor=actorFor(activeMemberSession(id)!);assert.ok(ministryPeopleManager(actor,ministry));assert.equal(ministryPeopleManager(actor,{...ministry,id:"unrelated",leaderId:"admin"}),false);
 assert.equal(count("members"),7);assert.equal(count("ministry_additional_leaders"),1);
 const pending=one<{pendingLeaders:string}>("SELECT pendingLeaders FROM ministry_import_directory WHERE ministryId IS NULL")!;assert.deepEqual(JSON.parse(pending.pendingLeaders),["Unknown"]);
});
test("scope and atomicity: a member cannot reconcile; inconsistent data rolls back all merges",()=>{
 const id=one<{id:string}>("SELECT id FROM members WHERE email='leader0@test.example'")!.id;
 assert.throws(()=>reconcileDirectory(createSession(id),input()),{status:403});
 const bad=input();bad.cells[1].time="19:00";assert.throws(()=>reconcileDirectory(token,bad));assert.equal(count("cell_merge_aliases"),0);
 const late=input();late.ministries[0].name="";assert.throws(()=>reconcileDirectory(token,late));assert.equal(count("cell_merge_aliases"),0);assert.equal(one<{n:number}>("SELECT count(*) n FROM cells WHERE archived=0")!.n,8);
});
