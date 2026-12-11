import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppSession, AppUserRole } from "../src/lib/auth/session";
import { closeDatabase, run } from "../src/lib/server/db";
import { executeActivityAction as act, getActivitySnapshot as view } from "../src/lib/server/activities";

let dir: string, admin: AppSession, teacher: AppSession, foreign: AppSession, first: AppSession, second: AppSession;
function account(id: string, roles: AppUserRole[]): AppSession {
  run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)", id, id, `${id}@test.test`, JSON.stringify(roles));
  return { memberId: id, name: id, email: `${id}@test.test`, roles, source: "signup" };
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ebd-leadership-"));
  process.env.COMMUNITY_DB_PATH = join(dir, "db.sqlite");
  admin = account("admin", ["admin"]);
  teacher = account("teacher", ["ebd_teacher", "ministry_leader"]);
  foreign = account("foreign", ["ebd_teacher"]);
  first = account("first", ["member_common"]);
  second = account("second", ["member_common"]);
});
afterEach(() => { closeDatabase(); rmSync(dir, { recursive: true, force: true }); });
function setup() {
  const group = act(admin, "class.save", { class: { name: "Own", teacherId: teacher.memberId, capacity: 10, visibility: "members" } }).data.classes.find(row => row.name === "Own")!;
  for (const person of [first, second]) act(teacher, "class.enroll", { classId: group.id, memberId: person.memberId });
  const lesson = act(teacher, "lesson.save", { lesson: { classId: group.id, title: "Lesson", startAt: "2099-01-01T12:00:00Z", endAt: "2099-01-01T13:00:00Z", checkinOpen: false } }).data.lessons.find(row => row.classId === group.id)!;
  return { group, lesson };
}
test("teacher enrolls another member only in their own class", () => {
  const { group } = setup();
  assert.equal(view(teacher).enrollments.filter(row => row.classId === group.id).length, 2);
  const other = act(admin, "class.save", { class: { name: "Other", teacherId: foreign.memberId, capacity: 10, visibility: "members" } }).data.classes.find(row => row.name === "Other")!;
  assert.throws(() => act(teacher, "class.enroll", { classId: other.id, memberId: first.memberId }), /permissão/);
  assert.equal(view(admin).enrollments.some(row => row.classId === other.id), false);
});
test("bulk attendance persists one complete roster and rejects foreign teacher and common member", () => {
  const { lesson } = setup();
  const payload = { lessonId: lesson.id, marks: [{ memberId: first.memberId, present: true }, { memberId: second.memberId, present: false }] };
  for (const actor of [foreign, first]) assert.throws(() => act(actor, "lesson.attendance.bulk", payload), /permissão/);
  const result = act(teacher, "lesson.attendance.bulk", payload);
  const marks = result.data.attendance.filter(row => row.lessonId === lesson.id);
  assert.equal(marks.length, 2);
  assert.equal(marks.find(row => row.memberId === first.memberId)?.present, true);
  assert.equal(marks.find(row => row.memberId === second.memberId)?.present, false);
  assert.equal(new Set(marks.map(row => row.recordedAt)).size, 1);
});
test("invalid later mark never partially updates attendance; cancelled and archived lessons reject bulk", () => {
  const { group, lesson } = setup();
  act(teacher, "attendance.save", { lessonId: lesson.id, memberId: first.memberId, present: false });
  for (const invalid of [
    { memberId: foreign.memberId, present: true },
    { memberId: second.memberId, present: "yes" },
    { memberId: first.memberId, present: false },
  ]) {
    assert.throws(() => act(teacher, "lesson.attendance.bulk", { lessonId: lesson.id, marks: [{ memberId: first.memberId, present: true }, invalid] }));
    const persisted = view(admin).attendance.filter(row => row.lessonId === lesson.id);
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].present, false);
  }
  const payload = { lessonId: lesson.id, marks: [{ memberId: first.memberId, present: true }] };
  act(admin, "class.archive", { id: group.id });
  assert.throws(() => act(teacher, "lesson.attendance.bulk", payload), /indisponível/);
  act(admin, "class.archive", { id: group.id, archived: false });
  act(teacher, "lesson.cancel", { id: lesson.id });
  assert.throws(() => act(teacher, "lesson.attendance.bulk", payload), /indisponível/);
});
