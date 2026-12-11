import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { authenticate, bootstrapAdmin, createSession, registerAccount, requestPasswordReset, resetPassword, resolveSession, revokeSession } from "../src/lib/server/auth";
import { closeDatabase, database } from "../src/lib/server/db";
import { executeCommunityAction as act, getCommunitySnapshot as view } from "../src/lib/server/community";

const password = "my-test-password-61";
let directory: string;
beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "test" });
  directory = mkdtempSync(join(tmpdir(), "atos29-test-"));
  process.env.COMMUNITY_DB_PATH = join(directory, "community.sqlite");
  process.env.MAIL_OUTBOX_DIR = join(directory, "mail");
  process.env.ADMIN_EMAIL = "admin@example.test";
  process.env.ADMIN_PASSWORD = password;
  process.env.ADMIN_NAME = "Administração";
  process.env.APP_BASE_URL = "http://localhost:3000";
  delete process.env.MAIL_WEBHOOK_URL;
});

test("duplicate public signup cannot overwrite credentials and gives a neutral error", () => {
  const manager = admin();
  const member = signup("Miriam");
  assert.throws(() => registerAccount({
    name: "Outro", email: "MIRIAM@example.test", phone: "11988887777", neighborhood: "Centro", password: "alternate-password",
  }), error => error instanceof Error && !/já está cadastrado/i.test(error.message));
  assert.equal(authenticate(member.email, password)?.name, "Miriam");
  assert.equal(view(manager).audit.filter(a => a.action === "member.register").length, 1);
});
afterEach(() => {
  closeDatabase();
  rmSync(directory, { recursive: true, force: true });
});
function signup(label: string) {
  return registerAccount({ name: label, email: label + "@example.test", phone: "11988887777", neighborhood: "Centro", password });
}
function admin() {
  bootstrapAdmin();
  return authenticate("ADMIN@example.test", password)!;
}

test("opaque sessions persist, reject forgery, expire and can be revoked", () => {
  const member = signup("Rute");
  const token = createSession(member.memberId!);
  closeDatabase();
  assert.equal(resolveSession(token)?.email, "rute@example.test");
  assert.equal(resolveSession(JSON.stringify({ ...member, roles: ["admin"] })), null);
  revokeSession(token);
  assert.equal(resolveSession(token), null);
  const expired = createSession(member.memberId!);
  database().exec("UPDATE sessions SET expiresAt=1");
  assert.equal(resolveSession(expired), null);
});

test("password reset is single use, revokes sessions and throttles repeated recovery", async () => {
  const member = signup("Abraao");
  const oldToken = createSession(member.memberId!);
  await requestPasswordReset("ghost@example.test");
  await requestPasswordReset(member.email);
  await requestPasswordReset(member.email);
  const files = readdirSync(process.env.MAIL_OUTBOX_DIR!);
  assert.equal(files.length, 1);
  const mail = JSON.parse(readFileSync(join(process.env.MAIL_OUTBOX_DIR!, files[0]), "utf8"));
  const secret = new URL(mail.url).searchParams.get("token")!;
  await resetPassword(secret, "replacement-password");
  assert.equal(resolveSession(oldToken), null);
  assert.equal(authenticate(member.email, password), null);
  assert.equal(authenticate(member.email, "replacement-password")?.memberId, member.memberId);
  await assert.rejects(async () => resetPassword(secret, "another-password"));
});

test("repeated failed logins are throttled across database connections", () => {
  const member = signup("David");
  for (let i = 0; i < 5; i++) assert.equal(authenticate(member.email, "wrong"), null);
  closeDatabase();
  assert.throws(() => authenticate(member.email, password), /tentativas/i);
});

test("self-signup can request a cell immediately and personal data still requires ownership", () => {
  const manager = admin();
  const first = signup("Lia");
  const second = signup("Sara");
  const cell = act(manager, "cell.save", { cell: { name: "Centro", neighborhood: "Centro", capacity: 5 } }).data.cells[0];
  assert.equal(act(first, "cell.request", { cellId: cell.id }).data.requests[0].status, "pending");
  assert.throws(() => act({ ...first, roles: ["admin"] }, "member.approve", { id: first.memberId }));
  const family = act(first, "family.save", { family: { name: "Rosa", relationship: "Filha", phone: "11988887777" } }).data.family[0];
  assert.equal(view(second).family.length, 0);
  assert.throws(() => act(second, "family.delete", { id: family.id }));
  assert.throws(() => act(second, "family.save", { family: { id: family.id, name: "Adulterado" } }));
  assert.deepEqual(view(first).members.map(m => m.id), [first.memberId]);
  const oldToken = createSession(first.memberId!);
  const changed = act(first, "profile.save", { profile: { name: "Lia Souza", email: "new@example.test", roles: ["admin"] } });
  assert.equal(changed.data.members[0].email, "lia@example.test");
  assert.deepEqual(changed.data.members[0].roles, ["member_common"]);
  assert.throws(() => act(second, "profile.review", { id: changed.data.profileChanges[0].id, approved: true }));
  act(manager, "profile.review", { id: changed.data.profileChanges[0].id, approved: true });
  assert.equal(resolveSession(oldToken), null);
  assert.equal(authenticate("new@example.test", password)?.name, "Lia Souza");
  assert.equal(authenticate("lia@example.test", password), null);
});

test("ministry leaders cannot create pastoral accounts; administrators create active common accounts", () => {
  const manager = admin();
  const ministry = signup("Samuel");
  act(manager, "member.save", { member: { id: ministry.memberId, roles: ["ministry_leader"] } });
  assert.throws(()=>act(ministry,"member.save",{member:{name:"Forbidden",email:"forbidden@test.test"}}));
  const created = act(manager, "member.save", { member: { name: "Eva", email: "eva@example.test" } });
  assert.equal(created.data.members.find(m => m.name === "Eva")?.approved, true);
  const imported = act(manager, "member.import", { rows: [{ name: "Noemi", email: "noemi@example.test" }] });
  assert.deepEqual(imported.data.members.find(m => m.name === "Noemi")?.roles, ["member_common"]);
  assert.equal(imported.data.members.find(m => m.name === "Noemi")?.approved, true);
});

test("imports accept valid rows, report duplicates and allow activation by recovery", async () => {
  const manager = admin();
  const row = { name: "Marta", email: "marta@example.test" };
  const result = act(manager, "member.import", { rows: [row, { ...row, email: "MARTA@example.test" }, { ...row, email: "invalid" }] });
  assert.equal(result.report?.importedCount, 1);
  assert.deepEqual(result.report?.issues.map(issue => issue.line), [3, 4]);
  await requestPasswordReset(row.email);
  const mail = JSON.parse(readFileSync(join(process.env.MAIL_OUTBOX_DIR!, readdirSync(process.env.MAIL_OUTBOX_DIR!)[0]), "utf8"));
  await resetPassword(new URL(mail.url).searchParams.get("token")!, password);
  const member = authenticate(row.email, password)!;
  const token = createSession(member.memberId!);
  act(manager, "member.archive", { id: member.memberId, archived: true });
  assert.equal(resolveSession(token), null);
  assert.equal(authenticate(row.email, password), null);
  assert.ok(view(manager).audit.some(a => a.action === "member.import"));
});

test("families consume capacity, transfers are atomic and leaders can only review their own cell", () => {
  const manager = admin();
  const leader = signup("Lucas");
  const first = signup("Joao");
  const second = signup("Maria");
  for (const person of [leader, first, second]) act(manager, "member.approve", { id: person.memberId });
  act(manager, "member.save", { member: { id: leader.memberId, roles: ["cell_leader", "member_common"] } });
  const cell = act(manager, "cell.save", { cell: { name: "Centro", neighborhood: "Centro", capacity: 2, leaderId: leader.memberId } }).data.cells[0];
  const other = act(manager, "cell.save", { cell: { name: "Zona Sul", neighborhood: "Sul", capacity: 1 } }).data.cells.find(c => c.name === "Zona Sul")!;
  const request = act(first, "cell.request", { cellId: cell.id }).data.requests[0];
  assert.throws(() => act(first, "cell.request", { cellId: cell.id }));
  const outside = act(second, "cell.request", { cellId: other.id }).data.requests[0];
  assert.deepEqual(view(leader).cells.map(c => c.id), [cell.id]);
  assert.deepEqual(view(leader).requests.map(r => r.id), [request.id]);
  assert.throws(() => act(leader, "cell.review", { id: outside.id, approved: true }));
  act(leader, "cell.review", { id: request.id, approved: true });
  act(first, "family.save", { family: { name: "Ana", relationship: "Filha", phone: "11988887777", linkedToCell: true } });
  assert.equal(view(leader).cells[0].vacancies, 0);
  assert.throws(() => act(manager, "cell.assign", { memberId: second.memberId, cellId: cell.id }));
  assert.throws(() => act(manager, "cell.assign", { memberId: first.memberId, cellId: other.id }));
  assert.throws(() => act(first, "family.save", { family: { name: "Outro", relationship: "Filho", phone: "11988887777", linkedToCell: true } }));
  assert.throws(() => act(manager, "cell.archive", { id: cell.id, archived: true }));
  assert.equal(view(first).members[0].cellId, cell.id);
  assert.equal(view(first).family.length, 1);
});

test("concurrent approvals from separate Node processes preserve the final available seat", async () => {
  const manager = admin();
  const cell = act(manager, "cell.save", { cell: { name: "Leste", neighborhood: "Leste", capacity: 1 } }).data.cells[0];
  const applicants = [signup("Pedro"), signup("Paulo")];
  const requests = applicants.map(person => {
    act(manager, "member.approve", { id: person.memberId });
    return act(person, "cell.request", { cellId: cell.id }).data.requests[0].id;
  });
  const worker = `
    const { executeCommunityAction } = require('./src/lib/server/community.ts');
    try {
      executeCommunityAction({ memberId: process.argv[1] }, 'cell.review', { id: process.argv[2], approved: true });
      process.stdout.write('approved');
    } catch (error) {
      if (error.status !== 400) throw error;
      process.stdout.write('full');
    }
  `;
  const results = await Promise.all(requests.map(id =>
    promisify(execFile)(process.execPath, ["--import", "tsx", "-e", worker, manager.memberId!, id], { windowsHide: true }),
  ));
  assert.deepEqual(results.map(result => result.stdout).sort(), ["approved", "full"]);
  const snapshot = view(manager);
  assert.equal(snapshot.cells[0].members, 1);
  assert.deepEqual(snapshot.requests.map(r => r.status).sort(), ["approved", "pending"]);
});

test("personal view isolates leadership records while allowing discovery of other active cells", () => {
  const manager = admin();
  const leader = signup("Mateus");
  act(manager, "member.approve", { id: leader.memberId });
  act(manager, "member.save", { member: { id: leader.memberId, roles: ["cell_leader", "member_common"] } });
  const privateCell = act(manager, "cell.save", { cell: { name: "Norte", neighborhood: "Norte", capacity: 2, leaderId: leader.memberId } }).data.cells[0];
  const other = act(manager, "cell.save", { cell: { name: "Sul", neighborhood: "Sul", capacity: 2 } }).data.cells.find(c => c.name === "Sul")!;
  const applicant = signup("Daniel");
  act(manager, "member.approve", { id: applicant.memberId });
  act(applicant, "cell.request", { cellId: privateCell.id });
  const result = act(leader, "cell.request", { cellId: other.id }, "member");
  assert.deepEqual(result.data.requests.map(r => r.memberId), [leader.memberId]);
  assert.deepEqual(result.data.members.map(m => m.id), [leader.memberId]);
  assert.equal(view(leader, "member").cells.length, 2);
  assert.deepEqual(result.data.audit, []);
  assert.deepEqual(view(leader).requests.map(r => r.memberId), [applicant.memberId]);
});

test("mutation authorization rechecks the raw session token after revocation", () => {
  const member = signup("Debora");
  const token = createSession(member.memberId!);
  act(token, "profile.save", { profile: { name: "Nome anterior" } });
  revokeSession(token);
  assert.throws(() => act(token, "profile.save", { profile: { name: "Mudança tardia" } }), error =>
    error instanceof Error && "status" in error && error.status === 401,
  );
  assert.equal(view(member).members[0].name, "Nome anterior");
});

test("expired password recovery tokens cannot replace the original password", async () => {
  const member = signup("Raquel");
  await requestPasswordReset(member.email);
  const outbox = process.env.MAIL_OUTBOX_DIR!;
  const mail = JSON.parse(readFileSync(join(outbox, readdirSync(outbox)[0]), "utf8"));
  database().exec("UPDATE password_resets SET expiresAt=1");
  assert.throws(() => resetPassword(new URL(mail.url).searchParams.get("token")!, "changed-password"));
  assert.equal(authenticate(member.email, password)?.memberId, member.memberId);
});

test("community snapshots contain plain objects for the server-to-client React boundary", () => {
  const manager = admin();
  const member = signup("Ester");
  act(manager, "member.approve", { id: member.memberId });
  const cell = act(manager, "cell.save", { cell: { name: "Oeste", neighborhood: "Oeste", capacity: 2 } }).data.cells[0];
  act(member, "cell.request", { cellId: cell.id });
  act(member, "profile.save", { profile: { email: "esternovo@example.test" } });
  const data = view(manager);
  for (const row of [data.audit[0], data.requests[0], data.profileChanges[0]]) {
    assert.equal(Object.getPrototypeOf(row) === Object.prototype, true);
  }
});
