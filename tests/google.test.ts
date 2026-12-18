import assert from "node:assert/strict";
import { restorePreCommerceSchema } from "./fixtures/pre-commerce";
import { randomUUID, createHash } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createSession, registerAccount, revokeSession } from "../src/lib/server/auth";
import { closeDatabase, database, one, run } from "../src/lib/server/db";
import { beginGoogle, consumeGoogleAttempt, exchangeGoogleCode, finishGoogle, verifyGoogleIdToken } from "../src/lib/server/google";

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "atos29-google-"));
  Object.assign(process.env, { NODE_ENV: "test", COMMUNITY_DB_PATH: join(directory, "db.sqlite"), GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "test-secret", APP_BASE_URL: "http://localhost:3000" });
  delete process.env.GOOGLE_REDIRECT_URI;
});
afterEach(() => {
  closeDatabase();
  rmSync(directory, { recursive: true, force: true });
});
function signup(email: string) {
  return registerAccount({ name: "Conta existente", email, phone: "21999998888", neighborhood: "Centro", password: "test-password-only" });
}
function attempt(token?: string) {
  const start = beginGoogle("/member", token);
  return consumeGoogleAttempt(start.url.searchParams.get("state"), start.binding);
}
const person = { subject: "1234567890", email: "maria@example.test", name: "Maria" };

test("authorization uses S256, nonce, browser-bound expiring state and a single-use exchange", () => {
  const start = beginGoogle("/member");
  const query = start.url.searchParams;
  assert.equal(start.url.origin, "https://accounts.google.com");
  assert.equal(query.get("redirect_uri"), "http://localhost:3000/auth/google/callback");
  assert.equal(query.get("code_challenge_method"), "S256");
  assert.throws(() => consumeGoogleAttempt(query.get("state"), randomUUID()));
  const record = consumeGoogleAttempt(query.get("state"), start.binding);
  assert.equal(record.nonce, query.get("nonce"));
  assert.equal(createHash("sha256").update(record.verifier).digest("base64url"), query.get("code_challenge"));
  assert.throws(() => consumeGoogleAttempt(query.get("state"), start.binding));
  const expired = beginGoogle("/member");
  run("UPDATE google_attempts SET expiresAt=1");
  assert.throws(() => consumeGoogleAttempt(expired.url.searchParams.get("state"), expired.binding));
});

test("verified identity creates an active common account and repeat login uses its stable subject", () => {
  const account = finishGoogle(attempt(), person);
  assert.deepEqual(account.roles, ["member_common"]);
  assert.equal(one<{ approved:number }>("SELECT approved FROM members WHERE id=?", account.memberId!)?.approved, 1);
  assert.equal(finishGoogle(attempt(), { ...person, email: "changed@example.test" }).memberId, account.memberId);
  run("UPDATE members SET archived=1 WHERE id=?", account.memberId!);
  assert.throws(() => finishGoogle(attempt(), person));
});

test("linking an existing account requires a matching email and the original live local session", () => {
  const existing = signup(person.email);
  const token = createSession(existing.memberId!);
  assert.throws(() => finishGoogle(attempt(), person));
  assert.throws(() => finishGoogle(attempt(token), { ...person, email: "different@example.test" }, token));
  assert.throws(() => finishGoogle(attempt(token), person, createSession(existing.memberId!)));
  const old = attempt(token);
  revokeSession(token);
  assert.throws(() => finishGoogle(old, person, token));
  const current = createSession(existing.memberId!);
  assert.equal(finishGoogle(attempt(current), person, current).memberId, existing.memberId);
  assert.equal(finishGoogle(attempt(), person).memberId, existing.memberId);
  assert.throws(() => finishGoogle(attempt(current), { ...person, subject: "other-identity" }, current));
  const another = signup("segunda@example.test");
  const otherToken = createSession(another.memberId!);
  assert.throws(() => finishGoogle(attempt(otherToken), { ...person, email: another.email }, otherToken));
});

test("Google ID token validation checks signature, issuer, audience, nonce, expiration and verified email", async () => {
  const key = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(key.publicKey), kid: "test" }] });
  const claims = { iss: "https://accounts.google.com", aud: "test-client", sub: person.subject, name: person.name, email: person.email, email_verified: true, nonce: "valid", exp: Math.floor(Date.now()/1000) + 600 };
  const signed = (overrides: object, signer = key.privateKey) => new SignJWT({ ...claims, ...overrides }).setProtectedHeader({ alg: "RS256", kid: "test" }).setIssuedAt().sign(signer);
  assert.deepEqual(await verifyGoogleIdToken(await signed({}), "valid", keys), person);
  for (const overrides of [{ iss: "other" }, { aud: "other" }, { nonce: "other" }, { email_verified: "true" }, { email_verified: false }, { exp: 1 }, { sub: "" }, { azp: "other" }]) {
    await assert.rejects(verifyGoogleIdToken(await signed(overrides), "valid", keys));
  }
  const anotherKey = await generateKeyPair("RS256");
  await assert.rejects(verifyGoogleIdToken(await signed({}, anotherKey.privateKey), "valid", keys));
});

test("migration activates legacy ordinary signups and imports without approving pending privileged accounts", () => {
  restorePreCommerceSchema();
  database().exec(`DROP TRIGGER activity_archive_member; DROP TABLE birthday_preferences; DROP TABLE calendar_entries;
    DROP TABLE event_registrations; DROP TABLE act_events; DROP TABLE ministry_assignments; DROP TABLE ministry_volunteers;
    DROP TABLE ministry_interests; DROP TABLE act_ministries; DROP TABLE ebd_materials; DROP TABLE ebd_attendance;
    DROP TABLE ebd_lessons; DROP TABLE ebd_enrollments; DROP TABLE ebd_classes;
    DROP TABLE oauth_accounts; DROP TABLE google_attempts; PRAGMA user_version=1`);
  for (const [id, source, role] of [["ordinary","signup","member_common"],["imported","imported","member_common"],["privileged","signup","cell_leader"]]) {
    run("INSERT INTO members(id,name,email,source,roles,approved) VALUES(?,?,?,?,?,0)", id, id, id+"@example.test", source, JSON.stringify([role]));
  }
  closeDatabase();
  assert.deepEqual(database().prepare("SELECT approved FROM members ORDER BY id").all().map(row => row.approved), [1, 1, 0]);
});

test("server exchanges the authorization code with PKCE and verifies the signed response against the provider keyset", async t => {
  const start = beginGoogle("/member");
  const params = start.url.searchParams;
  const record = consumeGoogleAttempt(params.get("state"), start.binding);
  const key = await generateKeyPair("RS256");
  const jwk = { ...await exportJWK(key.publicKey), kid: "provider-test" };
  const signed = await new SignJWT({ email: person.email, name: person.name, email_verified: true, nonce: params.get("nonce") })
    .setProtectedHeader({ alg: "RS256", kid: jwk.kid }).setIssuedAt().setIssuer("accounts.google.com")
    .setSubject(person.subject).setAudience("test-client").setExpirationTime("5m").sign(key.privateKey);
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [jwk] });
    if (url !== "https://oauth2.googleapis.com/token" || options.method !== "POST") throw new Error("Unexpected provider request");
    const values = new URLSearchParams(String(options.body));
    const validRequest = values.get("code") === "integration-test-code" && values.get("client_id") === "test-client"
      && values.get("client_secret") === "test-secret" && values.get("redirect_uri") === params.get("redirect_uri")
      && values.get("grant_type") === "authorization_code"
      && createHash("sha256").update(values.get("code_verifier") || "").digest("base64url") === params.get("code_challenge");
    return validRequest ? Response.json({ id_token: signed }) : new Response(null, { status: 400 });
  });
  await assert.rejects(exchangeGoogleCode("invalid", record));
  const identity = await exchangeGoogleCode("integration-test-code", record);
  assert.equal(finishGoogle(record, identity).email, person.email);
});

test("verified Google email claims only explicitly pre-registered unclaimed imported accounts",()=>{
 run("INSERT INTO members(id,name,email,source,roles,approved) VALUES('pre','Líder',?,'imported','[\"member_common\",\"cell_leader\"]',1)",person.email);
 assert.throws(()=>finishGoogle(attempt(),person));
 run("INSERT INTO member_preregistrations(memberId,createdAt) VALUES('pre','2026-12-18')");
 const account=finishGoogle(attempt(),person);
 assert.equal(account.memberId,"pre");assert.deepEqual(account.roles,["member_common","cell_leader"]);
 assert.equal(one<{n:number}>("SELECT count(*) n FROM members")!.n,1);
 assert.throws(()=>finishGoogle(attempt(),{...person,subject:"different-google-account"}));
 assert.equal(finishGoogle(attempt(),person).memberId,"pre");
});
