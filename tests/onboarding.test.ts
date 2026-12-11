import assert from "node:assert/strict";
import {afterEach,beforeEach,test} from "node:test";
import {closeDatabase,one,run} from "../src/lib/server/db";
import {createSession,revokeSession} from "../src/lib/server/auth";
import {getOnboarding,completeOnboarding} from "../src/lib/server/onboarding";

let token:string,previous:string|undefined;
beforeEach(()=>{
  closeDatabase();previous=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
  for(const id of ["person","leader","other"])run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",id,id,id+"@test.example",JSON.stringify([id==="leader"?"ministry_leader":"member_common"]));
  run("INSERT INTO cells(id,name,neighborhood,capacity) VALUES('cell','Célula A','Centro',20)");
  for(const id of ["music","media"])run("INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES(?,?,'','leader','[]')",id,id);
  token=createSession("person");
});
afterEach(()=>{closeDatabase();if(previous===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=previous;});

test("onboarding exposes self eligibility before offering a blocked completion",()=>{
  assert.equal(getOnboarding(token).memberId,"person");
  assert.equal(getOnboarding(token).canComplete,true);
  run("UPDATE members SET approved=0 WHERE id='person'");
  const data=getOnboarding(token);
  assert.equal(data.canComplete,false);
  assert.ok(data.eligibilityMessage);
  assert.throws(()=>completeOnboarding(token,{ministryIds:[],cellId:null}));
});

test("first access offers only active options and creates reviewed requests without granting roles",()=>{
  run("UPDATE act_ministries SET archived=1 WHERE id='media'");
  assert.equal(getOnboarding(token).completed,false);
  assert.deepEqual(getOnboarding(token).ministries.map(m=>m.id),["music"]);
  const result=completeOnboarding(token,{ministryIds:["music"],cellId:"cell"});
  assert.equal(result.completed,true);
  assert.equal(result.pendingCellId,"cell");
  assert.equal(result.currentCellId,null);
  assert.deepEqual(result.selectedMinistryIds,["music"]);
  assert.deepEqual(one<{roles:string;cellId:string|null}>("SELECT roles,cellId FROM members WHERE id='person'"),{roles:'["member_common"]',cellId:null});
  assert.equal(one<{total:number}>("SELECT count(*) total FROM ministry_volunteers")!.total,0);
  assert.equal(one<{status:string}>("SELECT status FROM ministry_interests WHERE memberId='person'")!.status,"new");
});
test("completion is idempotent across visits and supports several ministries or no links",()=>{
  completeOnboarding(token,{ministryIds:["music","media"],cellId:null});
  completeOnboarding(token,{ministryIds:["music","media"],cellId:null});
  assert.equal(one<{total:number}>("SELECT count(*) total FROM ministry_interests")!.total,2);
  assert.equal(getOnboarding(token).completed,true);
  const other=createSession("other");
  assert.equal(completeOnboarding(other,{ministryIds:[],cellId:null}).completed,true);
  assert.equal(getOnboarding(other).selectedMinistryIds.length,0);
});
test("invalid, archived or conflicting choices roll back all writes",()=>{
  for(const input of [{ministryIds:["music","missing"],cellId:null},{ministryIds:["music","music"],cellId:null},{ministryIds:["music"],cellId:"missing"},{ministryIds:[],cellId:null,roles:["admin"]}])assert.throws(()=>completeOnboarding(token,input));
  run("UPDATE act_ministries SET archived=1 WHERE id='media'");
  assert.throws(()=>completeOnboarding(token,{ministryIds:["music","media"],cellId:null}));
  assert.equal(getOnboarding(token).completed,false);
  assert.equal(one<{total:number}>("SELECT count(*) total FROM ministry_interests")!.total,0);
  assert.equal(one<{total:number}>("SELECT count(*) total FROM cell_requests")!.total,0);
});
test("existing memberships and pending requests are preserved, revoked credentials are rejected",()=>{
  run("UPDATE members SET cellId='cell' WHERE id='person'");
  run("INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES('vol','music','person','Voluntário',1)");
  completeOnboarding(token,{ministryIds:["music","media"],cellId:"cell"});
  assert.equal(one<{total:number}>("SELECT count(*) total FROM cell_requests")!.total,0);
  assert.equal(one<{total:number}>("SELECT count(*) total FROM ministry_volunteers")!.total,1);
  assert.deepEqual(getOnboarding(token).selectedMinistryIds.sort(),["media","music"]);
  const other=createSession("other");
  run("INSERT INTO cell_requests(id,memberId,cellId,createdAt) VALUES('pending','other','cell','2026-12-11')");
  completeOnboarding(other,{ministryIds:[],cellId:"cell"});
  assert.equal(one<{total:number}>("SELECT count(*) total FROM cell_requests")!.total,1);
  revokeSession(token);assert.throws(()=>getOnboarding(token),{status:401});
});
