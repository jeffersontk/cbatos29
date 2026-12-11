import assert from "node:assert/strict";
import { beforeEach, afterEach, test } from "node:test";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run } from "../src/lib/server/db";
import { executeCommunityAction as act, getCommunitySnapshot as view } from "../src/lib/server/community";

const roles: AppUserRole[] = ["admin","ministries_general_leader","ministry_leader","ministry_subleader","cell_leader","cells_general_leader","network_coordinator","ebd_teacher","store_manager","member_common"];
let original: string | undefined;
const session: AppSession = {memberId:"actor",name:"actor",email:"actor@test.example",roles:["admin"],source:"staff"};
function setRoles(values:AppUserRole[]) { run("UPDATE members SET roles=? WHERE id='actor'",JSON.stringify(values)); }
function ids(values:{id:string}[]) { return values.map(x=>x.id).sort(); }
beforeEach(()=>{
  closeDatabase(); original=process.env.COMMUNITY_DB_PATH; process.env.COMMUNITY_DB_PATH=":memory:";
  for(const id of ["actor","own","network","foreign","spouse","admin"])
    run("INSERT INTO members(id,name,email,phone,birthday,roles,approved) VALUES(?,?,?,?,?,?,1)",id,id,id+"@test.example","11999999999","1990-01-01",JSON.stringify(id==="admin"?["admin"]:id==="spouse"?["network_coordinator"]:["member_common"]));
  run("INSERT INTO cell_networks(id,name,color) VALUES('n','N','blue'),('other','Other','yellow')");
  run("INSERT INTO cell_network_coordinators(networkId,memberId) VALUES('n','actor'),('n','spouse')");
  run("INSERT INTO cells(id,name,neighborhood,capacity,leaderId,networkId) VALUES('a','A','Center',30,'actor','other'),('b','B','Center',30,NULL,'n'),('c','C','Center',30,NULL,'other')");
  for(const [id,cell] of [["actor","a"],["own","a"],["network","b"],["foreign","c"]]) run("UPDATE members SET cellId=? WHERE id=?",cell,id);
  for(const id of ["own","network","foreign"]) run("INSERT INTO family(id,memberId,name,relationship,phone,status) VALUES(?,?,?,?,?,?)","family-"+id,id,"Private "+id,"Child","11999999999","Ativo");
});
afterEach(()=>{closeDatabase();if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;});

test("audit all 1023 role subsets: member/family/managed-cell scopes equal cumulative single-role unions; personal views stay private",()=>{
  const singles=new Map(roles.map(role=>{setRoles([role]);return [role,view(session)] as const;}));
  for(let mask=1;mask<1<<roles.length;mask++) {
    const selected=roles.filter((_,i)=>mask&(1<<i)); setRoles(selected);
    const actual=view(session);
    for(const key of ["members","family"] as const) {
      const expected=[...new Set(selected.flatMap(r=>singles.get(r)![key].map(x=>x.id)))].sort();
      assert.deepEqual(ids(actual[key]),expected,`${selected}: ${key}`);
    }
    assert.deepEqual([...actual.cellLeadership!.managedCellIds].sort(),[...new Set(selected.flatMap(r=>singles.get(r)!.cellLeadership!.managedCellIds))].sort(),selected.join(","));
    const personal=view(session,"member");
    assert.deepEqual(ids(personal.members),["actor"]);
    assert.deepEqual(personal.family,[]);
    assert.deepEqual(personal.cellParticipants?.map(x=>Object.keys(x).sort()),Array(2).fill(["cellId","id","isLeader","name"]));
  }
});

test("audit all single roles against scoped mutations, role escalation, private foreign members",()=>{
  for(const role of roles) {
    setRoles([role]);
    const global=["admin","cells_general_leader"].includes(role);
    assert.equal(view(session).members.some(x=>x.id==="foreign"),global,role);
    const action=()=>act(session,"member.save",{member:{id:"foreign",name:"Edited"}});
    if(global) action(); else assert.throws(action,{status:403},role);
    if(role!=="admin") assert.throws(()=>act(session,"member.save",{member:{id:"actor",roles:["admin"]}}),{status:403},role);
    const cellAction=()=>act(session,"cell.save",{cell:{id:"c",schedule:"Friday"}});
    if(role==="admin"||role==="cells_general_leader") cellAction();else assert.throws(cellAction,{status:403},role);
  }
});

test("audit coordinator couples have individual assignments; local plus coordinator union cannot edit unrelated cell or leadership",()=>{
  setRoles(["network_coordinator","cell_leader"]);
  assert.deepEqual([...view(session).cellLeadership!.managedCellIds].sort(),["a","b"]);
  act(session,"cell.save",{cell:{id:"a",schedule:"Friday"}});
  act(session,"cell.save",{cell:{id:"b",schedule:"Saturday"}});
  assert.throws(()=>act(session,"cell.save",{cell:{id:"c",schedule:"Forbidden"}}),{status:403});
  assert.throws(()=>act(session,"cell.save",{cell:{id:"a",leaderId:null}}),{status:403});
  const spouse={...session,memberId:"spouse"};
  assert.deepEqual(view(spouse).cellLeadership!.managedCellIds,["b"]);
  run("DELETE FROM cell_network_coordinators WHERE memberId='actor'");
  assert.deepEqual(view(session).cellLeadership!.managedCellIds,["a"]);
  assert.deepEqual(view(spouse).cellLeadership!.managedCellIds,["b"]);
});

test("audit stale roles, unapproved, archived: management denied immediately",()=>{
  for(const update of ["roles='[\"member_common\"]'","approved=0"]) {
    setRoles(["admin"]);run("UPDATE members SET approved=1 WHERE id='actor'");
    run(`UPDATE members SET ${update} WHERE id='actor'`);
    assert.deepEqual(ids(view(session).members),["actor"]);
    assert.throws(()=>act(session,"cell.save",{cell:{id:"c",schedule:"Forbidden"}}),{status:403});
    assert.throws(()=>act(session,"member.approve",{id:"foreign"}),{status:403});
  }
  run("UPDATE members SET archived=1 WHERE id='actor'");
  assert.throws(()=>view(session),{status:403});
  assert.throws(()=>act(session,"profile.save",{profile:{name:"Forbidden"}}),{status:403});
});

test("ministry roles cannot disclose or edit unrelated pastoral members",()=>{
  for(const role of ["ministry_leader","ministries_general_leader"] as AppUserRole[]) {
    setRoles([role]);
    assert.equal(view(session).members.some(x=>x.id==="foreign"),false);
    assert.equal(view(session).family.some(x=>x.id==="family-foreign"),false);
    assert.throws(()=>act(session,"member.save",{member:{id:"foreign",name:"Changed by ministry"}}),{status:403});
  }
});
