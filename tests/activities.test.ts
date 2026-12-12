import assert from "node:assert/strict";
import { restorePreCommerceSchema } from "./fixtures/pre-commerce";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run, database } from "../src/lib/server/db";
import { createSession, revokeSession } from "../src/lib/server/auth";
import { executeCommunityAction as communityAct } from "../src/lib/server/community";
import {
  executeActivityAction as act,
  getActivitySnapshot as view,
  getPublicActivitySnapshot as publicView,
  uploadMaterial,
  downloadMaterial,
} from "../src/lib/server/activities";

let dir: string;
let admin: AppSession, teacher: AppSession, leader: AppSession, person: AppSession, other: AppSession;
function account(name: string, role: AppUserRole): AppSession {
  const email = name + "@example.test";
  run(
    "INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",
    name,
    name,
    email,
    JSON.stringify([role]),
  );
  return { memberId: name, name, email, roles: [role], source: "signup" };
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "atos29-activities-"));
  process.env.COMMUNITY_DB_PATH = join(dir, "db.sqlite");
  process.env.ACTIVITY_MATERIALS_DIR = join(dir, "materials");
  admin = account("Admin", "admin");
  teacher = account("Teacher", "ebd_teacher");
  leader = account("Leader", "ministry_leader");
  person = account("Member", "member_common");
  other = account("Other", "member_common");
});
afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});
const time = (minutes: number) => new Date(Date.now() + minutes * 60000).toISOString();
function makeClass() {
  return act(admin, "class.save", {
    class: { name: "Fundamentos", teacherId: teacher.memberId, capacity: 1, room: "Sala A", visibility: "public" },
  }).data.classes[0];
}

test("cancelled registrations do not grant access to later draft edits", () => {
  const event = act(admin, "event.save", { event: { title: "Published", location: "Templo", startAt: time(60), endAt: time(120), capacity: 2, status: "published", visibility: "members" } }).data.events[0];
  const registration = act(person, "event.register", { eventId: event.id }).data.registrations[0];
  act(person, "registration.cancel", { id: registration.id });
  act(admin, "event.save", { event: { id: event.id, title: "Private draft edits", status: "draft" } });
  assert.equal(view(person, "member").events.some(row => row.id === event.id), false);
  assert.equal(publicView().events.some(row => row.id === event.id), false);
});

test("interest availability remains editable without losing the conversation stage", () => {
  const ministry = act(admin, "ministry.save", { ministry: { name: "Recepção", leaderId: leader.memberId, openRoles: [] } }).data.ministries[0];
  const interest = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Sábado" }).data.interests[0];
  act(leader, "interest.review", { id: interest.id, status: "conversation" });
  const updated = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Domingo" }).data.interests[0];
  assert.equal(updated.status, "conversation");
  assert.equal(updated.availability, "Domingo");
});

test("archive and restore closes stale ministry interest and permits a fresh application", () => {
  const ministry = act(admin, "ministry.save", { ministry: { name: "Recepção", leaderId: leader.memberId, openRoles: [] } }).data.ministries[0];
  const interest = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Sábado" }).data.interests[0];
  act(leader, "interest.review", { id: interest.id, status: "integrated" });
  communityAct(admin, "member.archive", { id: person.memberId, archived: true });
  communityAct(admin, "member.archive", { id: person.memberId, archived: false });
  assert.equal(view(person).interests[0].status, "declined");
  const renewed = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Domingo" }).data.interests[0];
  assert.equal(renewed.status, "new");
  act(admin, "ministry.archive", { id: ministry.id, archived: true });
  act(admin, "ministry.archive", { id: ministry.id, archived: false });
  assert.equal(view(person).interests[0].status, "declined");
});

test("an admin cannot make another admin's calendar entry private", () => {
  const secondAdmin = account("SecondAdmin", "admin");
  const entry = act(admin, "calendar.save", { entry: { title: "Public", startAt: time(60), endAt: time(120), visibility: "public", category: "Culto", recurrence: "none" } }).data.manualEntries[0];
  assert.throws(() => act(secondAdmin, "calendar.save", { entry: { id: entry.id, visibility: "private", details: "My private notes" } }));
  assert.equal(view(admin).manualEntries[0].visibility, "public");
});

test("active activity owners cannot be demoted or archived until reassignment", () => {
  makeClass();
  act(admin, "ministry.save", { ministry: { name: "Equipe", leaderId: leader.memberId, openRoles: [] } });
  for (const owner of [teacher, leader]) {
    assert.throws(() => communityAct(admin, "member.save", { member: { id: owner.memberId, roles: ["member_common"] } }));
    assert.throws(() => communityAct(admin, "member.archive", { id: owner.memberId, archived: true }));
  }
});

test("an archived class must have an eligible teacher before restoration", () => {
  const group = makeClass();
  act(admin, "class.archive", { id: group.id, archived: true });
  communityAct(admin, "member.save", { member: { id: teacher.memberId, roles: ["member_common"] } });
  assert.throws(() => act(admin, "class.archive", { id: group.id, archived: false }));
  act(admin, "class.save", { class: { id: group.id, teacherId: admin.memberId } });
  act(admin, "class.archive", { id: group.id, archived: false });
  assert.equal(view(admin).classes.find(row => row.id === group.id)!.archived, false);
});

test("snapshot reads reject an opaque credential revoked after authentication", () => {
  const token = createSession(person.memberId!);
  assert.ok(view(token, "member"));
  revokeSession(token);
  assert.throws(() => view(token, "member"));
});

test("upgrade repairs already restored legacy members and archived ministry volunteers", () => {
  const ministry = act(admin, "ministry.save", { ministry: { name: "Legacy", leaderId: leader.memberId, openRoles: [] } }).data.ministries[0];
  const interest = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Sábado" }).data.interests[0];
  act(leader, "interest.review", { id: interest.id, status: "integrated" });
  // Reproduce the v3 archive+restore state: member active, volunteer inactive, interest still integrated.
  run("UPDATE ministry_volunteers SET active=0 WHERE memberId=?", person.memberId!);
  const oldMinistry = act(admin, "ministry.save", { ministry: { name: "Archived legacy", leaderId: leader.memberId, openRoles: [] } }).data.ministries.find(row => row.name === "Archived legacy")!;
  act(admin, "volunteer.save", { volunteer: { ministryId: oldMinistry.id, memberId: person.memberId, role: "Apoio", active: true } });
  run("UPDATE act_ministries SET archived=1 WHERE id=?", oldMinistry.id);
  restorePreCommerceSchema();
  database().exec("PRAGMA user_version=3");
  closeDatabase();
  assert.equal(view(person).interests[0].status, "declined");
  assert.equal(view(admin).volunteers.find(row => row.ministryId === oldMinistry.id)!.active, false);
});
test("EBD binds enrollment, check-in and attendance to the class, time and actor", () => {
  const group = makeClass();
  const lesson = act(teacher, "lesson.save", {
    lesson: { classId: group.id, title: "Aula", startAt: time(3), endAt: time(45), checkinOpen: true },
  }).data.lessons[0];
  const outsider = account("AnotherTeacher", "ebd_teacher");
  assert.throws(() => act(outsider, "lesson.cancel", { id: lesson.id }));
  assert.throws(() => act(person, "lesson.checkin", { lessonId: lesson.id, code: lesson.checkinCode }));
  act(person, "class.enroll", { classId: group.id });
  assert.throws(() => act(other, "class.enroll", { classId: group.id }));
  assert.equal(view(person).lessons[0].checkinCode, undefined);
  assert.equal(publicView().lessons[0]?.checkinCode, undefined);
  assert.equal(view(other).enrollments.length, 0);
  assert.throws(() => act(person, "lesson.checkin", { lessonId: lesson.id, code: "wrong" }));
  assert.equal(
    act(person, "lesson.checkin", { lessonId: lesson.id, code: lesson.checkinCode }).data.attendance[0].present,
    true,
  );
  assert.throws(() => act(person, "lesson.checkin", { lessonId: lesson.id, code: lesson.checkinCode }));
  assert.equal(
    act(teacher, "attendance.save", { lessonId: lesson.id, memberId: person.memberId, present: false }).data
      .attendance[0].present,
    false,
  );
  const late = act(teacher, "lesson.save", {
    lesson: { classId: group.id, title: "Futura", startAt: time(90), endAt: time(120), checkinOpen: true },
  }).data.lessons.find((l) => l.title === "Futura")!;
  assert.throws(() => act(person, "lesson.checkin", { lessonId: late.id, code: late.checkinCode }));
});
test("private materials require membership, correct signatures and a live session", () => {
  const group = makeClass();
  const doc = { name: "Aula.pdf", type: "application/pdf", bytes: Buffer.from("%PDF-1.4\ncontent\n%%EOF") };
  assert.throws(() => uploadMaterial(person, group.id, doc));
  for (const file of [
    { ...doc, name: "../Aula.pdf" },
    { ...doc, bytes: Buffer.from("wrong") },
    { ...doc, bytes: Buffer.alloc(10485761) },
  ])
    assert.throws(() => uploadMaterial(teacher, group.id, file));
  const material = uploadMaterial(teacher, group.id, doc).data.materials[0];
  assert.throws(() => downloadMaterial(person, material.id));
  act(person, "class.enroll", { classId: group.id });
  assert.equal(downloadMaterial(person, material.id).bytes.toString(), doc.bytes.toString());
  act(person, "class.unenroll", { classId: group.id });
  assert.throws(() => downloadMaterial(person, material.id));
  const token = createSession(teacher.memberId!);
  revokeSession(token);
  assert.throws(() => act(token, "material.delete", { id: material.id }));
  act(teacher, "material.delete", { id: material.id });
  assert.throws(() => downloadMaterial(teacher, material.id));
});
test("ministries integrate volunteers, isolate leadership and enforce conflicts and responses", () => {
  const ministry = act(admin, "ministry.save", {
    ministry: { name: "Música", leaderId: leader.memberId, openRoles: ["Voz"] },
  }).data.ministries[0];
  const interest = act(person, "ministry.interest", { ministryId: ministry.id, availability: "Sábado" }).data
    .interests[0];
  assert.throws(() => act(teacher, "interest.review", { id: interest.id, status: "integrated" }));
  const vol = act(leader, "interest.review", { id: interest.id, status: "integrated" }).data.volunteers[0];
  assert.equal(vol.memberId, person.memberId);
  const assignment = {
    ministryId: ministry.id,
    memberId: person.memberId,
    role: "Voz",
    startAt: time(60),
    endAt: time(120),
  };
  const slot = act(leader, "assignment.save", { assignment }).data.assignments[0];
  assert.throws(() => act(leader, "assignment.save", { assignment }));
  assert.throws(() => act(other, "assignment.respond", { id: slot.id, status: "confirmed" }));
  assert.equal(
    act(person, "assignment.respond", { id: slot.id, status: "replacement" }).data.assignments[0].status,
    "replacement",
  );
  assert.equal(view(other).assignments.length, 0);
  act(admin, "ministry.archive", { id: ministry.id, archived: true });
  assert.equal(view(person).assignments[0].status, "cancelled");
});
test("events use FIFO promotions, scoped confirmation codes and single-use check-in", () => {
  const event = act(admin, "event.save", {
    event: {
      title: "Encontro",
      location: "Templo",
      startAt: time(20),
      endAt: time(120),
      capacity: 1,
      status: "published",
      visibility: "public",
    },
  }).data.events[0];
  const first = act(person, "event.register", { eventId: event.id }).data.registrations[0];
  const second = act(other, "event.register", { eventId: event.id }).data.registrations[0];
  assert.equal(second.status, "waiting");
  const third = account("Third", "member_common");
  act(third, "event.register", { eventId: event.id });
  assert.throws(() => act(other, "event.register", { eventId: event.id }));
  act(person, "registration.cancel", { id: first.id });
  const promoted = view(other).registrations[0];
  assert.equal(promoted.status, "confirmed");
  assert.equal(view(third).registrations[0].status, "waiting");
  assert.equal(publicView().registrations.length, 0);
  assert.throws(() => act(other, "event.checkin", { eventId: event.id, code: promoted.confirmationCode }));
  act(admin, "event.checkin", { eventId: event.id, code: promoted.confirmationCode });
  assert.ok(view(other).registrations[0].checkedInAt);
  assert.throws(() => act(admin, "event.checkin", { eventId: event.id, code: promoted.confirmationCode }));
});
test("calendar omits invalid month days and private entries, birthdays require explicit consent", () => {
  const range = { from: "2027-01-01", to: "2027-03-31" };
  const entry = {
    title: "Culto",
    category: "Culto",
    visibility: "public",
    startAt: "2027-01-31T19:00:00-03:00",
    endAt: "2027-01-31T20:00:00-03:00",
    recurrence: "monthly",
    until: "2027-03-31",
  };
  act(admin, "calendar.save", { entry });
  act(admin, "calendar.save", { entry: { ...entry, title: "Privado", visibility: "private" } });
  run("UPDATE members SET birthday=? WHERE id=?", "1990-03-01", person.memberId!);
  assert.equal(view(other, undefined, range).calendar.filter((i) => i.source === "birthday").length, 0);
  act(person, "calendar.birthday", { visible: true });
  const calendar = view(other, undefined, range).calendar;
  assert.deepEqual(
    calendar.filter((i) => i.title === "Culto").map((i) => i.startAt),
    ["2027-01-31T22:00:00.000Z", "2027-03-31T22:00:00.000Z"],
  );
  assert.equal(calendar.filter((i) => i.source === "birthday").length, 1);
  assert.equal(
    calendar.some((i) => i.title === "Privado"),
    false,
  );
  assert.equal(publicView(range).calendar.length, 2);
  assert.deepEqual(publicView(range).people, []);
  assert.throws(() => publicView({ from: "2026-01-01", to: "2028-01-01" }));
});

test("birthday consent supports legacy profile dates and rejects missing or impossible dates", () => {
  const range = {from: "2027-04-01", to: "2027-04-30"};
  for (const birthday of ["12 de abril", "12/04/1990", "1990-04-12"]) {
    run("UPDATE members SET birthday=? WHERE id=?", birthday, person.memberId!);
    act(person, "calendar.birthday", {visible: true});
    const item = view(other, undefined, range).calendar.find(i => i.sourceId === person.memberId && i.source === "birthday");
    assert.ok(item);
    assert.match(item.startAt, /^2027-04-12/);
    assert.equal(publicView(range).calendar.some(i => i.source === "birthday"), false);
  }
  for (const birthday of ["", "31 de abril", "1990-02-29"]) {
    run("UPDATE members SET birthday=? WHERE id=?", birthday, person.memberId!);
    assert.throws(() => act(person, "calendar.birthday", {visible: true}), /aniversário válido/);
    act(person, "calendar.birthday", {visible: false});
  }
});

test("simultaneous registrations use one seat and archive/capacity changes promote the oldest eligible person", async () => {
  const date = { startAt: time(90), endAt: time(180) };
  const event = act(admin, "event.save", {
    event: { ...date, title: "Encontro", location: "Templo", capacity: 1, status: "published" },
  }).data.events[0];
  const worker = `
    const {executeActivityAction}=require('./src/lib/server/activities');
    executeActivityAction(process.argv[1],"event.register",{eventId:process.argv[2]});
  `;
  await Promise.all(
    [person, other].map((m) =>
      promisify(execFile)(
        process.execPath,
        ["--import", "tsx", "-e", worker, createSession(m.memberId!), event.id],
        { windowsHide: true },
      ),
    ),
  );
  const rows = view(admin).registrations;
  assert.equal(rows.filter((r) => r.status === "confirmed").length, 1);
  assert.equal(rows.filter((r) => r.status === "waiting").length, 1);
  const third = account("Third", "member_common");
  act(third, "event.register", { eventId: event.id });
  const oldest = rows.find((r) => r.status === "waiting")!;
  assert.deepEqual(
    view(admin)
      .registrations.filter((r) => r.status === "waiting")
      .map((r) => r.memberId),
    [oldest.memberId, third.memberId],
  );
  run("UPDATE members SET archived=1 WHERE id=?", rows.find((r) => r.status === "confirmed")!.memberId);
  assert.equal(view(admin).registrations.find((r) => r.id === oldest.id)?.status, "confirmed");
  assert.equal(act(admin, "event.save", { event: { id: event.id, capacity: 2 } }).data.events[0].registrations, 2);
  assert.throws(() =>
    act(admin, "event.checkin", { eventId: event.id, code: view(third).registrations[0].confirmationCode }),
  );
});

test("a reassignment resets the response, while conflicting times across ministries are rejected", () => {
  const first = act(admin, "ministry.save", { ministry: { name: "Recepção", leaderId: leader.memberId } }).data
    .ministries[0];
  const second = act(admin, "ministry.save", {
    ministry: { name: "Louvor", leaderId: admin.memberId },
  }).data.ministries.find((m) => m.name === "Louvor")!;
  for (const m of [first, second])
    act(admin, "volunteer.save", { volunteer: { ministryId: m.id, memberId: person.memberId, role: "Apoio" } });
  act(admin, "volunteer.save", { volunteer: { ministryId: first.id, memberId: other.memberId, role: "Apoio" } });
  const planned = {
    ministryId: first.id,
    memberId: person.memberId,
    role: "Apoio",
    startAt: time(60),
    endAt: time(120),
  };
  const slot = act(leader, "assignment.save", { assignment: planned }).data.assignments[0];
  act(person, "assignment.respond", { id: slot.id, status: "confirmed" });
  assert.throws(() => act(admin, "assignment.save", { assignment: { ...planned, ministryId: second.id } }));
  assert.throws(() => act(leader, "ministry.save", { ministry: { id: second.id, name: "Outro" } }));
  assert.equal(
    act(leader, "assignment.save", { assignment: { id: slot.id, memberId: other.memberId } }).data.assignments[0]
      .status,
    "pending",
  );
  assert.equal(view(person, "member").assignments.length, 0);
  assert.equal(view(other, "member").calendar.find((i) => i.source === "serving")?.sourceId, slot.id);
});

test("calendar keeps local weekly time across São Paulo daylight saving and accepts the transition date", () => {
  const range = { from: "2018-11-04", to: "2018-11-11" };
  act(admin, "calendar.save", {
    entry: {
      title: "Domingo",
      startAt: "2018-10-28T19:00:00-03:00",
      endAt: "2018-10-28T20:00:00-03:00",
      visibility: "public",
      recurrence: "weekly",
      until: "2018-11-11",
    },
  });
  assert.deepEqual(
    publicView(range).calendar.map((i) => i.startAt),
    ["2018-11-04T21:00:00.000Z", "2018-11-11T21:00:00.000Z"],
  );
  assert.throws(() => publicView({ from: "2027-01-01T00:00:00Z", to: "2028-01-02T00:00:01Z" }));
});

test("personal mode excludes archived resources held only as an instructor or manager", () => {
  const group = makeClass();
  const ministry = act(admin, "ministry.save", { ministry: { name: "Arquivo", leaderId: leader.memberId } }).data
    .ministries[0];
  act(admin, "ministry.archive", { id: ministry.id, archived: true });
  act(admin, "class.archive", { id: group.id, archived: true });
  assert.equal(view(teacher).classes.length, 1);
  assert.equal(view(leader).ministries.length, 1);
  assert.equal(view(teacher, "member").classes.length, 0);
  assert.equal(view(leader, "member").ministries.length, 0);
});


test("event feedback opens only after the event and authors control their own comments", () => {
  const saved=act(admin,"event.save",{event:{title:"Encontro concluído",location:"Igreja",description:"Comunhão",startAt:"2020-01-01T12:00:00Z",endAt:"2020-01-01T14:00:00Z",capacity:30,status:"published",visibility:"members"}});
  const event=saved.data.events.find(row=>row.title==="Encontro concluído")!;
  const result=act(person,"event.comment",{eventId:event.id,body:"Foi uma ótima experiência!"},"member");
  const comment=result.data.eventComments![0];
  assert.equal(comment.authorName,person.name);
  assert.equal(comment.canDelete,true);
  assert.equal(view(other,"member").eventComments![0].canDelete,false);
  assert.equal(publicView().eventComments!.length,0);
  assert.throws(()=>act(other,"event.comment.remove",{id:comment.id}));
  assert.throws(()=>act(person,"event.comment",{eventId:event.id,body:" "}));
  assert.throws(()=>act(person,"event.comment",{eventId:event.id,body:"x".repeat(1001)}));
  const future=act(admin,"event.save",{event:{title:"Encontro futuro",location:"Igreja",startAt:"2099-01-01T12:00:00Z",endAt:"2099-01-01T14:00:00Z",capacity:30,status:"published",visibility:"public"}}).data.events.find(row=>row.title==="Encontro futuro")!;
  assert.throws(()=>act(person,"event.comment",{eventId:future.id,body:"Ainda não aconteceu"}));
  act(admin,"event.cancel",{id:event.id});
  assert.equal(view(person,"member").eventComments!.length,0);
  assert.throws(()=>act(person,"event.comment",{eventId:event.id,body:"Cancelado"}));
  act(person,"event.comment.remove",{id:comment.id});
});
