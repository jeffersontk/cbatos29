import assert from "node:assert/strict";
import { beforeEach, afterEach, test } from "node:test";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppSession,AppUserRole } from "../src/lib/auth/session";
import { canAccessDashboardPath } from "../src/lib/auth/session";
import { closeDatabase,run } from "../src/lib/server/db";
import { activeMemberSession } from "../src/lib/server/auth";
import { executeActivityAction as act,getActivitySnapshot as view } from "../src/lib/server/activities";
let dir:string,admin:AppSession,lead:AppSession,sub:AppSession,groupLead:AppSession,person:AppSession,other:AppSession,general:AppSession;
function member(id:string,role:AppUserRole):AppSession { run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",id,id,id+"@test.test",JSON.stringify([role]));return {memberId:id,name:id,email:id+"@test.test",roles:[role],source:"signup"}; }
beforeEach(()=>{dir=mkdtempSync(join(tmpdir(),"ministry-hierarchy-"));process.env.COMMUNITY_DB_PATH=join(dir,"db.sqlite");admin=member("admin","admin");lead=member("lead","ministry_leader");sub=member("sub","ministry_subleader");groupLead=member("groupLead","member_common");person=member("person","member_common");other=member("other","member_common");general=member("general","ministries_general_leader");});
afterEach(()=>{closeDatabase();rmSync(dir,{recursive:true,force:true});});
function setup(){ const ministry=act(admin,"ministry.save",{ministry:{name:"Gênesis",leaderId:lead.memberId,subLeaderId:sub.memberId,openRoles:[]}}).data.ministries[0]; for(const m of [groupLead,person,other])act(lead,"volunteer.save",{volunteer:{ministryId:ministry.id,memberId:m.memberId}});const group=act(lead,"ministry.group.save",{group:{ministryId:ministry.id,name:"Transmissão",leaderId:groupLead.memberId}}).data.ministryGroups![0];for(const m of [groupLead,person])act(lead,"ministry.group.member",{groupId:group.id,memberId:m.memberId,active:true});return {ministry,group}; }
const future=(n:number)=>new Date(Date.now()+n*60000).toISOString();
test("hierarchy permits admissions only to ministry leadership and isolates group scheduling",()=>{const {ministry,group}=setup();const slot={ministryId:ministry.id,groupId:group.id,memberId:person.memberId,role:"Câmera",startAt:future(60),endAt:future(90)};const assignment=act(groupLead,"assignment.save",{assignment:slot}).data.assignments[0];assert.equal(view(groupLead).volunteers.length,2);assert.equal(view(groupLead).interests.length,0);assert.equal(view(groupLead,"member").assignments.length,0);assert.equal(view(person,"member").ministryGroupMembers!.length,1);for(const a of [sub,groupLead])assert.throws(()=>act(a,"volunteer.save",{volunteer:{ministryId:ministry.id,memberId:other.memberId}}));assert.throws(()=>act(groupLead,"ministry.save",{ministry:{id:ministry.id,name:"Changed"}}));assert.throws(()=>act(groupLead,"assignment.save",{assignment:{...slot,id:assignment.id,groupId:null}}));assert.throws(()=>act(groupLead,"assignment.save",{assignment:{...slot,memberId:other.memberId}}));act(sub,"assignment.save",{assignment:{id:assignment.id,notes:"OK"}});assert.equal(view(sub).ministries[0].canManagePeople,false);assert.equal(view(sub).ministries[0].canManageSchedule,true);assert.throws(()=>act(sub,"ministry.group.save",{group:{id:group.id,name:"Invalid"}}));act(general,"ministry.save",{ministry:{id:ministry.id,name:"Updated"}});assert.equal(view(general).ministries[0].name,"Updated");});
test("group scope cannot be stolen through reassignment and revokes immediately",()=>{const {ministry,group}=setup();const second=act(lead,"ministry.group.save",{group:{ministryId:ministry.id,name:"Outro",leaderId:other.memberId}}).data.ministryGroups!.find(g=>g.name==="Outro")!;act(lead,"ministry.group.member",{groupId:second.id,memberId:person.memberId,active:true});const slot=act(lead,"assignment.save",{assignment:{ministryId:ministry.id,groupId:second.id,memberId:person.memberId,role:"Som",startAt:future(60),endAt:future(90)}}).data.assignments[0];assert.equal(view(groupLead).assignments.length,0);assert.throws(()=>act(groupLead,"assignment.save",{assignment:{id:slot.id,groupId:group.id}}));assert.equal(activeMemberSession(groupLead.memberId!)!.canManageMinistries,true);act(lead,"volunteer.save",{volunteer:{ministryId:ministry.id,memberId:groupLead.memberId,active:false}});assert.equal(activeMemberSession(groupLead.memberId!)!.canManageMinistries,undefined);assert.throws(()=>act(groupLead,"assignment.cancel",{id:slot.id}));assert.equal(view(groupLead).volunteers.length,1);});
test("derived dashboard capabilities open only their own modules",()=>{setup();const session=activeMemberSession(groupLead.memberId!)!;assert.equal(canAccessDashboardPath(session,"/dashboard"),false);assert.equal(canAccessDashboardPath(session,"/dashboard/ministries"),true);for(const route of ["/dashboard/members","/dashboard/finance","/dashboard/events","/dashboard/anything","/dashboard/transmission"])assert.equal(canAccessDashboardPath(session,route),false);assert.equal(canAccessDashboardPath({...session,canManageBroadcast:true},"/dashboard/transmission"),true);});
test("a common active volunteer can be appointed subleader and loses access on deactivation",()=>{const {ministry}=setup();act(lead,"ministry.save",{ministry:{id:ministry.id,subLeaderId:person.memberId}});assert.equal(view(person).ministries[0].canManageSchedule,true);assert.equal(view(person).ministries[0].canManagePeople,false);assert.equal(activeMemberSession(person.memberId!)!.canManageMinistries,true);act(lead,"volunteer.save",{volunteer:{ministryId:ministry.id,memberId:person.memberId,active:false}});assert.equal(view(person).ministries[0].canManageSchedule,false);assert.equal(activeMemberSession(person.memberId!)!.canManageMinistries,undefined);});
test("a sole subleader can schedule but cannot manage members, events or communication",async()=>{const {ministry,group}=setup();const {executeCommunityAction}=await import("../src/lib/server/community");assert.throws(()=>executeCommunityAction(sub,"member.save",{member:{name:"Unauthorized",email:"unauthorized@test.test",roles:["member_common"]}}));assert.throws(()=>act(sub,"event.save",{event:{title:"Unauthorized",startAt:future(60),endAt:future(90),capacity:10,status:"published",visibility:"members"}}));for(const route of ["/dashboard/members","/dashboard/events","/dashboard/communication"])assert.equal(canAccessDashboardPath(sub,route),false);const result=act(sub,"assignment.save",{assignment:{ministryId:ministry.id,groupId:group.id,memberId:person.memberId,role:"Câmera",startAt:future(60),endAt:future(90)}});assert.equal(result.data.assignments.length,1);run("UPDATE members SET roles=? WHERE id=?",JSON.stringify(["ministry_subleader","ministry_leader"]),sub.memberId!);const cumulative=activeMemberSession(sub.memberId!)!;assert.equal(canAccessDashboardPath(cumulative,"/dashboard/events"),true);assert.doesNotThrow(()=>act(cumulative,"event.save",{event:{title:"Allowed",location:"Templo",startAt:future(120),endAt:future(150),capacity:10,status:"published",visibility:"members"}}));});


test("general ministry leadership inherits leader modules and operations without admin privileges", async () => {
  const {executeCommunityAction} = await import("../src/lib/server/community");
  const {ministry, group} = setup();
  for (const route of ["/dashboard/members", "/dashboard/events", "/dashboard/communication", "/dashboard/ministries", "/dashboard/calendar"]) {
    assert.equal(canAccessDashboardPath(lead, route), true);
    assert.equal(canAccessDashboardPath(general, route), true);
  }
  for (const route of ["/dashboard/landing", "/dashboard/finance", "/dashboard/entrepreneurs", "/dashboard/store", "/dashboard/transmission"]) assert.equal(canAccessDashboardPath(general, route), false);
  assert.doesNotThrow(() => executeCommunityAction(general, "member.save", {member: {name: "New member", email: "new@test.test", roles: ["member_common"]}}));
  assert.doesNotThrow(() => act(general, "event.save", {event: {title: "General event", location: "Templo", startAt: future(120), endAt: future(180), capacity: 20, status: "published", visibility: "members"}}));
  assert.doesNotThrow(() => act(general, "ministry.role.create", {id: ministry.id, name: "Fotografia"}));
  assert.doesNotThrow(() => act(general, "volunteer.save", {volunteer: {ministryId: ministry.id, memberId: other.memberId, role: "Fotografia", active: true}}));
  assert.doesNotThrow(() => act(general, "ministry.group.member", {groupId: group.id, memberId: other.memberId, active: true}));
  assert.doesNotThrow(() => act(general, "assignment.save", {assignment: {ministryId: ministry.id, groupId: group.id, memberId: person.memberId, role: "Fotografia", startAt: future(240), endAt: future(300)}}));
  const own = view(general).ministries.find(item => item.id === ministry.id)!;
  assert.equal(own.canManagePeople, true);
  assert.equal(own.canManageSchedule, true);
  assert.equal(own.canManageSettings, true);
  assert.throws(() => act(lead, "ministry.save", {ministry: {name: "Forbidden", leaderId: lead.memberId, openRoles: []}}));
  assert.doesNotThrow(() => act(general, "ministry.save", {ministry: {name: "New ministry", leaderId: general.memberId, openRoles: []}}));
  assert.throws(() => executeCommunityAction(general, "member.save", {member: {name: "Privilege escalation", email: "privilege@test.test", roles: ["admin"]}}));
});


test("ministry interest can be sent without availability text and preserves existing notes", () => {
  const {ministry} = setup();
  const applicant = member("applicant", "member_common");
  act(applicant, "ministry.interest", {ministryId: ministry.id});
  assert.equal(view(applicant,"member").interests[0].availability, "");
  act(applicant, "ministry.interest", {ministryId:ministry.id,availability:"Domingos"});
  act(applicant, "ministry.interest", {ministryId:ministry.id});
  assert.equal(view(applicant,"member").interests[0].availability, "Domingos");
});
