import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run } from "../src/lib/server/db";
import { createSession, revokeSession } from "../src/lib/server/auth";
import { executeActivityAction as act, getActivitySnapshot as view, getPublicActivitySnapshot as publicView } from "../src/lib/server/activities";

let dir: string, admin: AppSession, common: AppSession;
let serial = 0;
const roles: AppUserRole[] = ["admin", "ministries_general_leader", "ministry_leader", "ministry_subleader", "cell_leader", "cells_general_leader", "network_coordinator", "ebd_teacher", "store_manager", "member_common"];
function account(assigned: AppUserRole[]): AppSession {
  const id = `audit-${++serial}`;
  run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)", id, id, `${id}@test.test`, JSON.stringify(assigned));
  return { memberId: id, name: id, email: `${id}@test.test`, roles: assigned, source: "signup" };
}
const time = (n: number) => new Date(Date.now() + n * 60000).toISOString();
const eventInput = () => ({ title: `Event-${++serial}`, location: "Temple", startAt: time(3), endAt: time(60), capacity: 30, status: "published", visibility: "members" });
function event() { return act(admin, "event.save", { event: eventInput() }).data.events.find(e => e.title === `Event-${serial}`)!; }
function classroom(owner: AppSession) {
  const name = `Class-${++serial}`;
  return act(admin, "class.save", { class: { name, teacherId: owner.memberId, capacity: 20, visibility: "members" } }).data.classes.find(c => c.name === name)!;
}
function ministry(owner: AppSession, sub?: AppSession) {
  const name = `Ministry-${++serial}`;
  return act(admin, "ministry.save", { ministry: { name, leaderId: owner.memberId, subLeaderId: sub?.memberId, openRoles: [] } }).data.ministries.find(m => m.name === name)!;
}
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "permissions-activities-audit-")); process.env.COMMUNITY_DB_PATH = join(dir, "db.sqlite"); admin = account(["admin"]); common = account(["member_common"]); });
afterEach(() => { closeDatabase(); rmSync(dir, { recursive: true, force: true }); });

for (const role of roles) test(`single role ${role}: event creation and calendar write boundary`, () => {
  const actor = account([role]);
  const manages = ["admin", "ministries_general_leader", "ministry_leader", "cells_general_leader", "network_coordinator", "ebd_teacher"].includes(role);
  if (manages) assert.doesNotThrow(() => act(actor, "event.save", { event: eventInput() }));
  else assert.throws(() => act(actor, "event.save", { event: eventInput() }));
  const write = () => act(actor, "calendar.save", { entry: { title: "Private", startAt: time(5), endAt: time(10), visibility: "private" } });
  if (role === "admin") assert.doesNotThrow(write); else assert.throws(write);
});

for (const assigned of [["ebd_teacher"], ["ebd_teacher", "store_manager"], ["ebd_teacher", "ministry_leader"], ["ebd_teacher", "ministry_subleader"], ["ebd_teacher", "cell_leader"], ["ebd_teacher", "network_coordinator"]] as AppUserRole[][]) test(`cumulative ${assigned.join("+")}: EBD ownership survives without widening`, () => {
  const actor = account(assigned), outsider = account(["ebd_teacher"]);
  const own = classroom(actor), foreign = classroom(outsider);
  act(common, "class.enroll", { classId: foreign.id });
  const ownLesson = act(actor, "lesson.save", { lesson: { classId: own.id, title: "Own", startAt: time(3), endAt: time(30), checkinOpen: true } }).data.lessons.find(l => l.classId === own.id)!;
  const foreignLesson = act(outsider, "lesson.save", { lesson: { classId: foreign.id, title: "Foreign", startAt: time(3), endAt: time(30), checkinOpen: true } }).data.lessons.find(l => l.classId === foreign.id)!;
  assert.ok(view(actor).lessons.find(l => l.id === ownLesson.id)?.checkinCode);
  assert.equal(view(actor).lessons.find(l => l.id === foreignLesson.id)?.checkinCode, undefined);
  assert.equal(view(actor).enrollments.some(e => e.classId === foreign.id), false);
  for (const [action, payload] of [["class.save", { class: { id: foreign.id, name: "Stolen" } }], ["lesson.cancel", { id: foreignLesson.id }], ["class.enroll", { classId: foreign.id, memberId: actor.memberId }], ["attendance.save", { lessonId: foreignLesson.id, memberId: common.memberId, present: true }]] as const) {
    // Self-enrollment is intentionally permitted to every approved member.
    if (action === "class.enroll") assert.doesNotThrow(() => act(actor, action, payload));
    else assert.throws(() => act(actor, action, payload));
  }
  assert.throws(() => act(actor, "lesson.save", { lesson: { id: foreignLesson.id, classId: own.id, title: "Stolen" } }));
  assert.equal(view(actor, "member").lessons.find(l => l.id === ownLesson.id)?.checkinCode, undefined);
});

test("cumulative ministry leader + teacher keeps two disjoint ministry scopes", () => {
  const actor = account(["ministry_leader", "ebd_teacher"]), other = account(["ministry_leader"]);
  const own = ministry(actor), foreign = ministry(other);
  for (const m of [own, foreign]) act(admin, "volunteer.save", { volunteer: { ministryId: m.id, memberId: common.memberId } });
  act(account(["member_common"]), "ministry.interest", { ministryId: foreign.id, availability: "private foreign availability" });
  assert.equal(view(actor).ministries.find(m => m.id === own.id)?.canManagePeople, true);
  assert.equal(view(actor).ministries.find(m => m.id === foreign.id)?.canManagePeople, false);
  assert.equal(view(actor).interests.some(i => i.ministryId === foreign.id), false);
  assert.equal(view(actor).volunteers.some(v => v.ministryId === foreign.id), false);
  assert.throws(() => act(actor, "volunteer.save", { volunteer: { ministryId: foreign.id, memberId: actor.memberId } }));
  assert.throws(() => act(actor, "ministry.save", { ministry: { id: foreign.id, name: "Stolen" } }));
});

test("derived group manager plus unrelated teacher cannot schedule another group; revocation is immediate", () => {
  const leader = account(["ministry_leader"]), actor = account(["ebd_teacher"]), other = account(["member_common"]);
  const m = ministry(leader);
  for (const p of [actor, other, common]) act(leader, "volunteer.save", { volunteer: { ministryId: m.id, memberId: p.memberId } });
  const makeGroup = (name: string, owner: AppSession) => act(leader, "ministry.group.save", { group: { ministryId: m.id, name, leaderId: owner.memberId } }).data.ministryGroups!.find(g => g.name === name)!;
  const own = makeGroup("own", actor), foreign = makeGroup("foreign", other);
  for (const group of [own, foreign]) act(leader, "ministry.group.member", { groupId: group.id, memberId: common.memberId, active: true });
  const slot = (groupId: string) => ({ ministryId: m.id, groupId, memberId: common.memberId, role: "Support", startAt: time(120), endAt: time(150) });
  assert.doesNotThrow(() => act(actor, "assignment.save", { assignment: slot(own.id) }));
  assert.throws(() => act(actor, "assignment.save", { assignment: slot(foreign.id) }));
  assert.throws(() => act(actor, "volunteer.save", { volunteer: { ministryId: m.id, memberId: other.memberId } }));
  act(leader, "volunteer.save", { volunteer: { ministryId: m.id, memberId: actor.memberId, active: false } });
  assert.throws(() => act(actor, "assignment.save", { assignment: slot(own.id) }));
});

test("common actions remain self-only and calendar private entries remain owner-only even to admin", () => {
  const other = account(["member_common"]), secondAdmin = account(["admin"]), e = event();
  act(other, "event.register", { eventId: e.id });
  const registration = view(other).registrations[0];
  assert.equal(view(common).registrations.length, 0);
  assert.throws(() => act(common, "registration.cancel", { id: registration.id }));
  assert.throws(() => act(common, "event.checkin", { eventId: e.id, code: registration.confirmationCode }));
  const entry = act(admin, "calendar.save", { entry: { title: "Secret", details: "secret details", startAt: time(5), endAt: time(10), visibility: "private" } }).data.manualEntries[0];
  for (const actor of [common, secondAdmin]) {
    assert.equal(view(actor).manualEntries.some(x => x.id === entry.id), false);
    assert.equal(view(actor).calendar.some(x => x.title === "Secret"), false);
    assert.throws(() => act(actor, "calendar.save", { entry: { id: entry.id, title: "Stolen" } }));
    assert.throws(() => act(actor, "calendar.delete", { id: entry.id }));
  }
  assert.equal(publicView().manualEntries.some(x => x.id === entry.id), false);
});

test("revoked token and archived member reject snapshots and mutations", () => {
  const token = createSession(common.memberId!);
  revokeSession(token);
  assert.throws(() => view(token));
  assert.throws(() => act(token, "calendar.birthday", { visible: true }));
  run("UPDATE members SET archived=1 WHERE id=?", common.memberId!);
  assert.throws(() => view(common));
  assert.throws(() => act(common, "calendar.birthday", { visible: true }));
});

test("unapproved role combinations cannot invoke privileged writes or enrollment", () => {
  const actor = account(["ministry_leader", "ebd_teacher", "store_manager"]), group = classroom(account(["ebd_teacher"]));
  run("UPDATE members SET approved=0 WHERE id=?", actor.memberId!);
  assert.throws(() => act(actor, "event.save", { event: eventInput() }));
  assert.throws(() => act(actor, "class.enroll", { classId: group.id }));
});

test("OBSERVED APPROVAL GATING INCONSISTENCY: unapproved registrant is still accepted at event check-in", () => {
  const e = event();
  const registration = act(common, "event.register", { eventId: e.id }).data.registrations[0];
  run("UPDATE members SET approved=0 WHERE id=?", common.memberId!);
  // Observation only: enrollment/registration requires approval, but check-in does not.
  // Whether pending role approval must invalidate existing participation needs a policy decision.
  assert.doesNotThrow(() => act(admin, "event.checkin", { eventId: e.id, code: registration.confirmationCode }));
  assert.ok(view(admin).registrations.find(r => r.id === registration.id)?.checkedInAt);
});

test("event management requires explicit responsibility and live eligible role", () => {
  const actor = account(["ebd_teacher", "store_manager"]), e = event();
  const registration = act(common, "event.register", { eventId: e.id }).data.registrations[0];
  assert.equal(view(actor).registrations.some(r => r.id === registration.id), false);
  assert.throws(() => act(actor, "event.save", { event: { id: e.id, title: "Unrelated teacher edit" } }));
  assert.throws(() => act(actor, "event.checkin", { eventId: e.id, code: registration.confirmationCode }));
  act(admin,"event.save",{event:{id:e.id,responsibleId:actor.memberId}});
  assert.equal(view(actor).events.find(x=>x.id===e.id)?.canManage,true);
  assert.equal(view(actor).registrations.some(r=>r.id===registration.id),true);
  assert.doesNotThrow(()=>act(actor,"event.save",{event:{id:e.id,title:"Assigned"}}));
  run("UPDATE members SET roles=? WHERE id=?",JSON.stringify(["store_manager"]),actor.memberId!);
  assert.equal(view(actor).events.find(x=>x.id===e.id)?.canManage,false);
  assert.equal(view(actor).registrations.some(r=>r.id===registration.id),false);
  assert.throws(()=>act(actor,"registration.cancel",{id:registration.id}));
});

test("archived classes and ministries reject new operational activity", () => {
  const actor = account(["ebd_teacher", "ministry_leader"]), c = classroom(actor), m = ministry(actor);
  act(admin, "class.archive", { id: c.id, archived: true });
  act(admin, "ministry.archive", { id: m.id, archived: true });
  assert.throws(() => act(actor, "lesson.save", { lesson: { classId: c.id, title: "Forbidden", startAt: time(5), endAt: time(10) } }));
  assert.throws(() => act(common, "class.enroll", { classId: c.id }));
  assert.throws(() => act(actor, "volunteer.save", { volunteer: { ministryId: m.id, memberId: common.memberId } }));
  assert.equal(view(actor).ministries.find(row => row.id === m.id)?.canManageSchedule, false);
});

for (const extra of ["member_common", "store_manager", "ebd_teacher"] as AppUserRole[]) test(`subleader + ${extra}: assignment scope is own ministry only`, () => {
  const actor = account(["ministry_subleader", extra]), leader = account(["ministry_leader"]), other = account(["ministry_leader"]);
  const own = ministry(leader, actor), foreign = ministry(other);
  for (const m of [own, foreign]) act(admin, "volunteer.save", { volunteer: { ministryId: m.id, memberId: common.memberId } });
  const assignment = (ministryId: string) => ({ ministryId, memberId: common.memberId, role: "Support", startAt: time(180), endAt: time(210) });
  assert.doesNotThrow(() => act(actor, "assignment.save", { assignment: assignment(own.id) }));
  assert.throws(() => act(actor, "assignment.save", { assignment: assignment(foreign.id) }));
  assert.throws(() => act(actor, "volunteer.save", { volunteer: { ministryId: own.id, memberId: other.memberId } }));
  assert.equal(view(actor).ministries.find(m => m.id === own.id)?.canManagePeople, false);
  assert.equal(view(actor).volunteers.some(v => v.ministryId === foreign.id), false);
});

test("all 1023 role subsets preserve singleton unions for actual activity snapshots and writes", () => {
  const actor = account(["ebd_teacher", "ministry_leader"]), foreignOwner = account(["ebd_teacher", "ministry_leader"]);
  const ownClass = classroom(actor), foreignClass = classroom(foreignOwner);
  const ownMinistry = ministry(actor), foreignMinistry = ministry(foreignOwner);
  const ownLesson = act(admin, "lesson.save", { lesson: { classId: ownClass.id, title: "Own lesson", startAt: time(5), endAt: time(30), checkinOpen: true } }).data.lessons.find(l => l.classId === ownClass.id)!;
  const foreignLesson = act(admin, "lesson.save", { lesson: { classId: foreignClass.id, title: "Foreign lesson", startAt: time(5), endAt: time(30), checkinOpen: true } }).data.lessons.find(l => l.classId === foreignClass.id)!;
  for (const c of [ownClass, foreignClass]) act(common, "class.enroll", { classId: c.id });
  const volunteerIds: string[] = [], assignmentIds: string[] = [];
  for (const m of [ownMinistry, foreignMinistry]) {
    const v = act(admin, "volunteer.save", { volunteer: { ministryId: m.id, memberId: common.memberId } }).data.volunteers.find(v => v.ministryId === m.id)!;
    volunteerIds.push(v.id);
    const offset = assignmentIds.length * 60;
    const a = act(admin, "assignment.save", { assignment: { ministryId: m.id, memberId: common.memberId, role: "Support", startAt: time(200 + offset), endAt: time(230 + offset) } }).data.assignments.find(a => a.ministryId === m.id)!;
    assignmentIds.push(a.id);
    act(account(["member_common"]), "ministry.interest", { ministryId: m.id });
  }
  const e = event();
  act(common, "event.register", { eventId: e.id });
  const probes: [string, Record<string, unknown>][] = [
    ["lesson.save", { lesson: { id: ownLesson.id, title: "Own lesson" } }],
    ["lesson.save", { lesson: { id: foreignLesson.id, title: "Foreign lesson" } }],
    ...volunteerIds.map(id => ["volunteer.save", { volunteer: { id, role: "Support" } }] as [string, Record<string, unknown>]),
    ...assignmentIds.map(id => ["assignment.save", { assignment: { id, notes: "Matrix" } }] as [string, Record<string, unknown>]),
    ["event.save", { event: { id: e.id, title: e.title } }],
  ];
  function select(assigned: AppUserRole[]) { run("UPDATE members SET roles=? WHERE id=?", JSON.stringify(assigned), actor.memberId!); }
  function scope() {
    const s = view(actor);
    return {
      codes: s.lessons.filter(l => l.checkinCode).map(l => l.id).sort(),
      enrollments: s.enrollments.map(r => r.id).sort(),
      volunteers: s.volunteers.map(r => r.id).sort(),
      assignments: s.assignments.map(r => r.id).sort(),
      interests: s.interests.map(r => r.id).sort(),
      registrations: s.registrations.map(r => r.id).sort(),
      peopleManagement: s.ministries.filter(m => m.canManagePeople).map(m => m.id).sort(),
      scheduleManagement: s.ministries.filter(m => m.canManageSchedule).map(m => m.id).sort(),
    };
  }
  function writes() {
    return probes.map(([action, payload]) => {
      try { act(actor, action, payload); return true; }
      catch (error) { assert.equal((error as { status?: number }).status, 403, `${action}: unexpected validation failure`); return false; }
    });
  }
  // These baselines test union composition, not the correctness of single-role policy.
  const singles = roles.map(role => { select([role]); return { scope: scope(), writes: writes() }; });
  let combinations = 0;
  const started = Date.now();
  for (let mask = 1; mask < 1 << roles.length; mask++) {
    const indices = roles.map((_, i) => i).filter(i => mask & (1 << i));
    select(indices.map(i => roles[i]));
    const actual = scope();
    for (const key of Object.keys(actual) as (keyof typeof actual)[]) {
      const expected = [...new Set(indices.flatMap(i => singles[i].scope[key]))].sort();
      assert.deepEqual(actual[key], expected, `subset ${mask}: ${key} exceeds or loses singleton union`);
    }
    assert.deepEqual(writes(), probes.map((_, p) => indices.some(i => singles[i].writes[p])), `subset ${mask}: write union`);
    const member = view(actor, "member");
    assert.equal(member.lessons.some(l => l.checkinCode), false, `subset ${mask}: member code leak`);
    for (const row of [...member.enrollments, ...member.volunteers, ...member.assignments, ...member.interests, ...member.registrations]) assert.equal(row.memberId, actor.memberId, `subset ${mask}: foreign member data`);
    assert.equal(member.ministries.some(m => m.canManagePeople || m.canManageSchedule), false, `subset ${mask}: member management`);
    combinations++;
  }
  assert.equal(combinations, 1023);
  console.info(`Activity matrix: ${combinations} subsets, ${combinations * probes.length} mutation probes, ${Date.now() - started}ms`);
});

test("event creator owns only their events; legacy unassigned and reassigned events are isolated", () => {
  const owner = account(["ebd_teacher"]), other = account(["ministry_leader", "network_coordinator"]);
  const input = eventInput();
  const own = act(owner,"event.save",{event:input}).data.events.find(e=>e.title===input.title)!;
  assert.equal(own.creatorId,owner.memberId);
  assert.equal(own.responsibleId,owner.memberId);
  assert.equal(own.canManage,true);
  assert.equal(view(other).events.find(e=>e.id===own.id)?.canManage,false);
  assert.throws(()=>act(other,"event.cancel",{id:own.id}),{status:403});
  assert.throws(()=>act(owner,"event.save",{event:{id:own.id,responsibleId:other.memberId}}),{status:403});
  act(admin,"event.save",{event:{id:own.id,responsibleId:other.memberId}});
  assert.equal(view(owner).events.find(e=>e.id===own.id)?.canManage,false);
  assert.equal(view(other).events.find(e=>e.id===own.id)?.canManage,true);
  act(admin,"event.save",{event:{id:own.id,responsibleId:null}});
  assert.equal(view(other).events.find(e=>e.id===own.id)?.canManage,false);
  assert.equal(view(admin).events.find(e=>e.id===own.id)?.canManage,true);
  assert.throws(()=>act(admin,"event.save",{event:{id:own.id,responsibleId:common.memberId}}),{status:403});
  const legacy = event();
  run("UPDATE act_events SET creatorId=NULL,responsibleId=NULL WHERE id=?",legacy.id);
  assert.equal(view(owner).events.find(e=>e.id===legacy.id)?.canManage,false);
  assert.equal(view(other).events.find(e=>e.id===legacy.id)?.canManage,false);
  assert.equal(view(admin).events.find(e=>e.id===legacy.id)?.canManage,true);
});
