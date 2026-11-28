import assert from "node:assert/strict";
import { beforeEach,afterEach,test } from "node:test";
import { run,closeDatabase } from "../src/lib/server/db";
import { executeCommunityAction as act,getCommunitySnapshot as view } from "../src/lib/server/community";
import type { AppSession,AppUserRole } from "../src/lib/auth/session";

function person(id:string,roles:AppUserRole[]):AppSession {
  run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",id,id,id+"@example.test",JSON.stringify(roles));
  return {memberId:id,name:id,email:id+"@example.test",roles,source:"staff"};
}
let original:string|undefined;
let admin:AppSession,general:AppSession,blue:AppSession,yellow:AppSession,local:AppSession,partner:AppSession;
let a:string,b:string,networkA:string,networkB:string;
beforeEach(()=>{
  closeDatabase();original=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
  admin=person("admin",["admin"]);general=person("general",["cells_general_leader"]);
  blue=person("blue",["network_coordinator"]);yellow=person("yellow",["network_coordinator"]);
  local=person("local",["cell_leader"]);partner=person("partner",["cell_leader"]);
  person("yellow-local",["cell_leader"]);
  networkA=act(admin,"network.save",{network:{name:"Azul",color:"blue",coordinatorIds:["blue"]}}).data.networks![0].id;
  networkB=act(general,"network.save",{network:{name:"Amarela",color:"yellow",coordinatorIds:["yellow"]}}).data.networks!.find(n=>n.name==="Amarela")!.id;
  a=act(blue,"cell.save",{cell:{name:"Cell A",neighborhood:"Centro",capacity:20,networkId:networkA,leaderId:"local",coLeaderId:"partner"}}).data.cells[0].id;
  b=act(yellow,"cell.save",{cell:{name:"Cell B",neighborhood:"Centro",capacity:20,networkId:networkB,leaderId:"yellow-local"}}).data.cells[0]?.id ?? "";
});
afterEach(()=>{closeDatabase();if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;});

test("general sees all cells, coordinators see their networks, both local leaders manage the cell",()=>{
  assert.equal(view(general).cells.length,2);
  assert.deepEqual(view(blue).cells.map(c=>c.id),[a]);
  assert.deepEqual(view(partner).cellLeadership!.managedCellIds,[a]);
  act(partner,"cell.save",{cell:{id:a,schedule:"Quinta 20h"}});
  assert.throws(()=>act(blue,"cell.save",{cell:{id:b,name:"Forbidden"}}),{status:403});
  assert.throws(()=>act(blue,"cell.save",{cell:{id:a,networkId:networkB}}),{status:403});
  assert.throws(()=>act(local,"cell.save",{cell:{id:a,coLeaderId:null}}),{status:403});
  assert.throws(()=>act(blue,"network.save",{network:{id:networkA,name:"No"}}),{status:403});
});
test("leadership requires distinct eligible accounts and no marital relationship",()=>{
  assert.throws(()=>act(admin,"cell.save",{cell:{id:a,coLeaderId:"local"}}));
  person("common",["member_common"]);
  assert.throws(()=>act(admin,"cell.save",{cell:{id:a,coLeaderId:"common"}}));
  assert.throws(()=>act(admin,"network.save",{network:{id:networkA,coordinatorIds:["blue","blue"]}}));
  assert.throws(()=>act(admin,"network.save",{network:{id:networkA,coordinatorIds:["blue","yellow","general"]}}));
  assert.throws(()=>act(admin,"member.save",{member:{id:"partner",roles:["member_common"]}}));
  assert.throws(()=>act(admin,"member.archive",{id:"blue",archived:true}));
});
test("network member/family/request data remains scoped and personal portal stays personal",()=>{
  person("pa",["member_common"]);person("pb",["member_common"]);
  act(admin,"cell.assign",{memberId:"pa",cellId:a});act(admin,"cell.assign",{memberId:"pb",cellId:b});
  assert.ok(view(blue).members.some(m=>m.id==="pa"));
  assert.ok(!view(blue).members.some(m=>m.id==="pb"));
  assert.deepEqual(view(general,"member").members.map(m=>m.id),["general"]);
  assert.throws(()=>act(blue,"cell.assign",{memberId:"pb",cellId:a}),{status:403});
  const pb:AppSession={memberId:"pb",name:"pb",email:"pb@example.test",source:"staff",roles:["member_common"]};
  const request=act(pb,"cell.request",{cellId:a}).data.requests[0];
  assert.throws(()=>act(blue,"cell.review",{id:request.id,approved:true}),{status:403});
  act(general,"cell.review",{id:request.id,approved:true});
});
test("restoring a cell removes both invalid leaders without promoting an invalid partner",()=>{
  act(admin,"cell.archive",{id:a,archived:true});
  act(admin,"member.save",{member:{id:"local",roles:["member_common"]}});
  act(admin,"member.save",{member:{id:"partner",roles:["member_common"]}});
  act(admin,"cell.archive",{id:a,archived:false});
  const restored=view(admin).cells.find(c=>c.id===a)!;
  assert.equal(restored.leaderId,null);assert.equal(restored.coLeaderId,null);
});
test("coordinators can discover eligible unassigned leaders without private profile data",()=>{
  person("candidate",["cell_leader"]);
  const data=view(blue);
  assert.ok(!data.members.some(m=>m.id==="candidate"));
  assert.deepEqual(data.cellLeaderCandidates?.find(m=>m.id==="candidate"),{id:"candidate",name:"candidate"});
});
test("accumulated local and coordinator roles unite scopes without changing leadership outside the network",()=>{
  run("UPDATE members SET roles=? WHERE id='blue'",JSON.stringify(["network_coordinator","cell_leader"]));
  act(admin,"cell.save",{cell:{id:b,coLeaderId:"blue"}});
  assert.equal(view(blue).cells.length,2);
  act(blue,"cell.save",{cell:{id:b,schedule:"Friday"}});
  assert.throws(()=>act(blue,"cell.save",{cell:{id:b,coLeaderId:null}}),{status:403});
  act(general,"network.save",{network:{id:networkA,coordinatorIds:[]}});
  assert.throws(()=>act(blue,"cell.save",{cell:{id:a,schedule:"Forbidden after reassignment"}}),{status:403});
  assert.deepEqual(view(blue).cells.map(c=>c.id),[b]);
});
