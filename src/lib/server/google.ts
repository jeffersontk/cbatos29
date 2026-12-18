import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { sanitizeRedirectPath } from "../auth/session";
import { activeMemberSession, resolveSession } from "./auth";
import { one, run, transaction } from "./db";
import { emailAddress, field } from "./validation";

export const GOOGLE_COOKIE = "cb_atos29_google";
export const GOOGLE_ATTEMPT_SECONDS = 600;
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const secret = () => randomBytes(32).toString("base64url");
const hash = (input: string) => createHash("sha256").update(input).digest("base64url");
export class GoogleError extends Error {
  constructor(readonly reason: "config" | "link" | "failed" | "cancelled") {
    super(reason);
  }
}
function configuration() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new GoogleError("config");
  const production = process.env.NODE_ENV === "production";
  try {
    const base = new URL(process.env.APP_BASE_URL || (production ? "" : "http://localhost:3000"));
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
    if (base.protocol !== "https:" && (production || !local || base.protocol !== "http:")) throw new Error();
    if (base.username || base.password || base.search || base.hash || base.pathname !== "/") throw new Error();
    const redirect = new URL(process.env.GOOGLE_REDIRECT_URI || "/auth/google/callback", base);
    if (redirect.href !== new URL("/auth/google/callback", base).href) throw new Error();
    return { clientId, clientSecret, redirectUri: redirect.href, origin: base.origin };
  } catch {
    throw new GoogleError("config");
  }
}
export function googleConfigured() {
  try { configuration(); return true; } catch { return false; }
}
export function beginGoogle(next: string | null, linkToken?: string) {
  const config = configuration();
  const state = secret();
  const binding = secret();
  const verifier = secret();
  const nonce = secret();
  const nextPath = next && next.length <= 2048 ? sanitizeRedirectPath(next, "") : "";
  transaction(() => {
    const session = linkToken === undefined ? null : resolveSession(linkToken);
    if (linkToken !== undefined && !session?.memberId) throw new GoogleError("failed");
    run("DELETE FROM google_attempts WHERE expiresAt<=?", Date.now());
    run(`INSERT INTO google_attempts(stateHash,bindingHash,nonce,verifier,nextPath,expiresAt,linkingMemberId,linkingSessionHash)
      VALUES(?,?,?,?,?,?,?,?)`, hash(state), hash(binding), nonce, verifier, nextPath, Date.now()+GOOGLE_ATTEMPT_SECONDS*1000,
      session?.memberId ?? null, linkToken ? hash(linkToken) : null);
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code", scope: "openid email profile",
    state, nonce, code_challenge_method: "S256", code_challenge: hash(verifier), prompt: "select_account",
  }).toString();
  return { url, binding };
}
interface GoogleAttempt {
  nonce: string;
  verifier: string;
  nextPath: string;
  expiresAt: number;
  linkingMemberId: string | null;
  linkingSessionHash: string | null;
}
export function consumeGoogleAttempt(state?: string | null, binding?: string | null) {
  if (!state || !binding || !/^[\w-]{43}$/.test(state) || !/^[\w-]{43}$/.test(binding)) throw new GoogleError("failed");
  return transaction(() => {
    const record = one<GoogleAttempt>(`DELETE FROM google_attempts WHERE stateHash=? AND bindingHash=? AND expiresAt>?
      RETURNING nonce,verifier,nextPath,expiresAt,linkingMemberId,linkingSessionHash`, hash(state), hash(binding), Date.now());
    if (!record) throw new GoogleError("failed");
    return record;
  });
}
interface GoogleIdentity { subject: string; email: string; name: string }
export async function verifyGoogleIdToken(token: string, nonce: string, jwks: JWTVerifyGetKey = keys): Promise<GoogleIdentity> {
  const { clientId } = configuration();
  const { payload } = await jwtVerify(token, jwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"], audience: clientId, algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "nonce", "email", "email_verified"], maxTokenAge: "1h",
  });
  if (payload.nonce !== nonce || payload.email_verified !== true || !payload.sub || payload.sub.length > 255) throw new GoogleError("failed");
  if ((payload.azp !== undefined || (Array.isArray(payload.aud) && payload.aud.length > 1)) && payload.azp !== clientId) throw new GoogleError("failed");
  const email = emailAddress(payload.email);
  return { subject: field(payload.sub, "identidade", true, 255), email, name: field(payload.name || email.split("@")[0], "nome", true) };
}
export async function exchangeGoogleCode(code: string | null, attempt: GoogleAttempt) {
  if (!code || code.length > 4096) throw new GoogleError("failed");
  const config = configuration();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      code, code_verifier: attempt.verifier, grant_type: "authorization_code", redirect_uri: config.redirectUri,
      client_id: config.clientId, client_secret: config.clientSecret,
    }),
  });
  if (!response.ok) throw new GoogleError("failed");
  const tokens = await response.json();
  if (typeof tokens.id_token !== "string") throw new GoogleError("failed");
  return verifyGoogleIdToken(tokens.id_token, attempt.nonce);
}
export function finishGoogle(attempt: GoogleAttempt, identity: GoogleIdentity, token?: string) {
  return transaction(() => {
    if (attempt.expiresAt <= Date.now()) throw new GoogleError("failed");
    const existing = one<{ memberId: string }>("SELECT memberId FROM oauth_accounts WHERE provider='google' AND subject=?", identity.subject);
    let id = existing?.memberId;
    let action: string | undefined;
    if (attempt.linkingMemberId) {
      const local = resolveSession(token);
      if (!token || hash(token) !== attempt.linkingSessionHash || local?.memberId !== attempt.linkingMemberId || local.email !== identity.email) throw new GoogleError("failed");
      if (id && id !== local.memberId) throw new GoogleError("failed");
      if (!id && one("SELECT subject FROM oauth_accounts WHERE provider='google' AND memberId=?", local.memberId)) throw new GoogleError("failed");
      id = local.memberId;
      if (!existing) action = "google.link";
    } else if (!id) {
      const registered=one<{id:string}>("SELECT id FROM members WHERE email=?", identity.email);
      if(registered) {
        // Only explicitly pre-registered, unclaimed accounts may be claimed by
        // the verified Google email. Ordinary accounts retain explicit linking.
        const claimable=one("SELECT m.id FROM members m JOIN member_preregistrations p ON p.memberId=m.id WHERE m.id=? AND p.completedAt IS NULL AND m.source='imported' AND m.passwordHash IS NULL AND m.approved=1 AND m.archived=0 AND NOT EXISTS(SELECT 1 FROM oauth_accounts o WHERE o.memberId=m.id)",registered.id);
        if(!claimable)throw new GoogleError("link");
        id=registered.id; action="google.preregistration.claim";
      } else {
        id = randomUUID();
        run("INSERT INTO members(id,email,name,source,approved) VALUES(?,?,?,'signup',1)", id, identity.email, identity.name);
        action = "google.register";
      }
    }
    const session = id ? activeMemberSession(id) : null;
    if (!session || !id) throw new GoogleError("failed");
    if (action) {
      run("INSERT INTO oauth_accounts(provider,subject,memberId) VALUES('google',?,?)", identity.subject, id);
      run("INSERT INTO audit VALUES(?,?,?,?,?)", randomUUID(), id, action, id, new Date().toISOString());
    }
    return session;
  });
}
