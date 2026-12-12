import { sanitizeRedirectPath } from "../auth/session";
import { SESSION_LIFETIME_MS } from "../auth/session-policy";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AppSession, SessionSource } from "../auth/session";
import { one, run, transaction } from "./db";
import { CommunityError, emailAddress, field, phoneNumber, valid } from "./validation";
import { hasBroadcastAssignment, hasMinistryManagementAssignment } from "./broadcast-access";

const loginWindow = 15 * 60_000;
const resetWindow = 30 * 60_000;
const dummySalt = randomBytes(16).toString("hex");
const dummyDigest = scryptSync(randomBytes(32), dummySalt, 64).toString("hex");
const dummyPasswordHash = dummySalt + "." + dummyDigest;

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const secret = () => randomBytes(32).toString("base64url");

function newPassword(value: unknown) {
  valid(typeof value === "string" && value.length >= 10 && value.length <= 128, "Use uma senha de 10 a 128 caracteres.");
  const salt = randomBytes(16).toString("hex");
  return salt + "." + scryptSync(value, salt, 64).toString("hex");
}
function checkPassword(value: string, encoded: string) {
  const [salt, hash] = encoded.split(".");
  return timingSafeEqual(scryptSync(value, salt, 64), Buffer.from(hash, "hex"));
}
type LoginRow = { id: string; name: string; email: string; source: SessionSource; roles: string; approved: number; passwordHash: string | null };
function sessionFor(row: LoginRow): AppSession {
  return { memberId: row.id, name: row.name, email: row.email, source: row.source, roles: row.approved ? JSON.parse(row.roles) : ["member_common"],...(row.approved && hasBroadcastAssignment(row.id)?{canManageBroadcast:true}:{}),...(row.approved && hasMinistryManagementAssignment(row.id)?{canManageMinistries:true}:{}) };
}
const loginColumns = "m.id, m.name, m.email, m.source, m.roles, m.approved";
export function activeMemberSession(memberId: string): AppSession | null {
  const row = one<LoginRow>(`SELECT ${loginColumns} FROM members m WHERE m.id=? AND m.archived=0`, memberId);
  return row ? sessionFor(row) : null;
}
export function registerAccount(input: { name: string; email: string; phone: string; neighborhood: string; password: string }): AppSession {
  const email = emailAddress(input.email);
  const name = field(input.name, "nome", true);
  const phone = phoneNumber(input.phone, true);
  const neighborhood = field(input.neighborhood, "bairro", true);
  const password = newPassword(input.password);
  const id = randomUUID();
  return transaction(() => {
    valid(!one("SELECT id FROM members WHERE email=?", email), "Não foi possível criar o acesso. Confira os dados ou use a recuperação de senha.");
    run("INSERT INTO members(id,name,email,phone,neighborhood,passwordHash,source,approved) VALUES(?,?,?,?,?,?,'signup',1)", id, name, email, phone, neighborhood, password);
    run("INSERT INTO audit VALUES(?,?,?,?,?)", randomUUID(), id, "member.register", id, new Date().toISOString());
    return { memberId: id, name, email, source: "signup", roles: ["member_common"] };
  });
}

export function bootstrapAdmin() {
  const email = emailAddress(process.env.ADMIN_EMAIL);
  const name = field(process.env.ADMIN_NAME || "Administração", "nome", true);
  const password = newPassword(process.env.ADMIN_PASSWORD);
  return transaction(() => {
    const current = one<{ roles: string; source: string }>("SELECT roles,source FROM members WHERE email=?", email);
    if (current) {
      valid(current.source === "staff" && JSON.parse(current.roles).includes("admin"), "Já existe outro cadastro com esse e-mail.");
      return;
    }
    run("INSERT INTO members(id,name,email,passwordHash,source,approved,roles,status) VALUES(?,?,?,?,'staff',1,?,'Ativo')", randomUUID(), name, email, password, JSON.stringify(["admin"]));
  });
}

function attempts(key: string) {
  run("DELETE FROM rate_limits WHERE expiresAt<=?", Date.now());
  return one<{ count: number }>("SELECT count FROM rate_limits WHERE key=?", key)?.count ?? 0;
}
function increment(key: string, window: number) {
  run("INSERT INTO rate_limits(key,count,expiresAt) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1", key, Date.now() + window);
}
export function authenticate(emailInput: string, password: string): AppSession | null {
  if (typeof emailInput !== "string" || emailInput.length > 254 || typeof password !== "string" || password.length > 128) return null;
  const email = emailInput.trim().toLowerCase();
  const key = "login-" + digest(email);
  return transaction(() => {
    if (attempts(key) >= 5) throw new CommunityError("Muitas tentativas de acesso. Tente novamente em 15 minutos.", 429);
    const row = one<LoginRow>(`SELECT ${loginColumns}, m.passwordHash FROM members m WHERE m.email=? AND m.archived=0`, email);
    const matches = checkPassword(password, row?.passwordHash || dummyPasswordHash);
    if (!matches || !row?.passwordHash) {
      increment(key, loginWindow);
      return null;
    }
    run("DELETE FROM rate_limits WHERE key=?", key);
    return sessionFor(row);
  });
}

export function createSession(memberId: string) {
  const token = secret();
  transaction(() => {
    valid(one("SELECT id FROM members WHERE id=? AND archived=0", memberId), "Conta indisponível.");
    run("DELETE FROM sessions WHERE expiresAt<=?", Date.now());
    run("INSERT INTO sessions(hash,memberId,expiresAt) VALUES(?,?,?)", digest(token), memberId, Date.now() + SESSION_LIFETIME_MS);
  });
  return token;
}
export function resolveSession(token?: string | null): AppSession | null {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const row = one<LoginRow>(`SELECT ${loginColumns} FROM sessions s JOIN members m ON m.id=s.memberId
    WHERE s.hash=? AND s.expiresAt>? AND m.archived=0`, digest(token), Date.now());
  return row ? sessionFor(row) : null;
}

/** Extend only a currently valid credential. Internal permission reads do not renew it. */
export function renewSession(token?: string | null): { session: AppSession; expiresAt: number } | null {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  return transaction(() => {
    const now = Date.now();
    const row = one<LoginRow & { expiresAt: number }>(`SELECT ${loginColumns}, s.expiresAt FROM sessions s JOIN members m ON m.id=s.memberId
      WHERE s.hash=? AND s.expiresAt>? AND m.archived=0`, digest(token), now);
    if (!row) return null;
    const expiresAt = Math.max(row.expiresAt, now + SESSION_LIFETIME_MS);
    run("UPDATE sessions SET expiresAt=? WHERE hash=?", expiresAt, digest(token));
    return { session: sessionFor(row), expiresAt };
  });
}
export function revokeSession(token?: string | null) {
  if (token) run("DELETE FROM sessions WHERE hash=?", digest(token));
}
export function revokeCredentials(memberId: string) {
  run("DELETE FROM sessions WHERE memberId=?", memberId);
  run("DELETE FROM password_resets WHERE memberId=?", memberId);
}

async function deliverRecovery(email: string, token: string, next: string) {
  const production = process.env.NODE_ENV === "production";
  const base = process.env.APP_BASE_URL || (!production && "http://localhost:3000");
  valid(base, "Configure APP_BASE_URL.");
  const url = new URL("/auth/reset-password", base);
  valid(!production || url.protocol === "https:", "Configure APP_BASE_URL com HTTPS.");
  url.searchParams.set("token", token);
  url.searchParams.set("next", sanitizeRedirectPath(next, "/member"));
  const mail = { to: email, subject: "Crie uma nova senha para a Comunidade Atos 29", url: url.href, text: "Use este link em até 30 minutos para definir sua senha: " + url.href };
  const webhook = process.env.MAIL_WEBHOOK_URL;
  if (webhook) {
    valid(!production || new URL(webhook).protocol === "https:", "Configure MAIL_WEBHOOK_URL com HTTPS.");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.MAIL_WEBHOOK_TOKEN) headers.Authorization = "Bearer " + process.env.MAIL_WEBHOOK_TOKEN;
    const response = await fetch(webhook, { method: "POST", headers, body: JSON.stringify(mail), redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Falha no transporte de e-mail.");
    return;
  }
  valid(!production, "Configure MAIL_WEBHOOK_URL para enviar e-mail em produção.");
  const directory = process.env.MAIL_OUTBOX_DIR || join("data", "mail-outbox");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(join(directory, randomUUID() + ".json"), JSON.stringify(mail, null, 2), { mode: 0o600, flag: "wx" });
}
export async function requestPasswordReset(input: string, next = "/member") {
  if (typeof input !== "string" || input.length > 254) return;
  const email = input.trim().toLowerCase();
  const key = "recovery-" + digest(email);
  const token = transaction(() => {
    if (attempts(key)) return;
    increment(key, 60_000);
    const member = one<{ id: string }>("SELECT id FROM members WHERE email=? AND archived=0", email);
    if (!member) return;
    const value = secret();
    run("INSERT INTO password_resets(hash,memberId,expiresAt) VALUES(?,?,?) ON CONFLICT(memberId) DO UPDATE SET hash=excluded.hash,expiresAt=excluded.expiresAt", digest(value), member.id, Date.now() + resetWindow);
    return value;
  });
  if (token) {
    try {
      await deliverRecovery(email, token, next);
    } catch {
      run("DELETE FROM password_resets WHERE hash=?", digest(token));
      console.error("Falha ao enviar e-mail de recuperação. Verifique APP_BASE_URL e o transporte de e-mail.");
    }
  }
}
export function resetPassword(token: string, password: string) {
  valid(typeof token === "string" && /^[\w-]{43}$/.test(token), "Link inválido ou expirado.");
  transaction(() => {
    const row = one<{ memberId: string; email: string }>("SELECT r.memberId,m.email FROM password_resets r JOIN members m ON m.id=r.memberId WHERE r.hash=? AND r.expiresAt>? AND m.archived=0", digest(token), Date.now());
    valid(row, "Link inválido ou expirado.");
    run("UPDATE members SET passwordHash=? WHERE id=?", newPassword(password), row.memberId);
    revokeCredentials(row.memberId);
    run("DELETE FROM rate_limits WHERE key=?", "login-" + digest(row.email));
    run("INSERT INTO audit VALUES(?,?,?,?,?)", randomUUID(), row.memberId, "password.reset", row.memberId, new Date().toISOString());
  });
}
