import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME, resolveRedirectPath } from "@/lib/auth/session";
import { setAuthSession } from "@/lib/auth/server";
import { resolveSession } from "@/lib/server/auth";
import { consumeGoogleAttempt, exchangeGoogleCode, finishGoogle, GoogleError, GOOGLE_COOKIE } from "@/lib/server/google";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function redirect(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  let linkingId: string | null = null;
  try {
    const attempt = consumeGoogleAttempt(params.get("state"), store.get(GOOGLE_COOKIE)?.value);
    linkingId = attempt.linkingMemberId;
    store.set(GOOGLE_COOKIE, "", { path: "/auth/google", maxAge: 0, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    if (params.has("error")) throw new GoogleError(params.get("error") === "access_denied" ? "cancelled" : "failed");
    const identity = await exchangeGoogleCode(params.get("code"), attempt);
    const session = finishGoogle(attempt, identity, token);
    const base = new URL(process.env.APP_BASE_URL || "http://localhost:3000");
    const destination = new URL(linkingId ? "/member?google=linked" : resolveRedirectPath(session, attempt.nextPath), base);
    if (destination.origin !== base.origin) throw new GoogleError("failed");
    await setAuthSession(session);
    return redirect(destination.href);
  } catch (error) {
    const reason = error instanceof GoogleError ? error.reason : "failed";
    if (linkingId && resolveSession(token)?.memberId === linkingId) return redirect("/member?google=failed");
    return redirect("/login?googleError=" + reason);
  }
}
