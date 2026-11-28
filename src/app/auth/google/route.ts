import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { beginGoogle, GoogleError, GOOGLE_ATTEMPT_SECONDS, GOOGLE_COOKIE } from "@/lib/server/google";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const link = params.get("mode") === "link";
  try {
    const store = await cookies();
    const token = store.get(AUTH_COOKIE_NAME)?.value;
    if (link && (!token || request.headers.get("sec-fetch-site") === "cross-site")) throw new GoogleError("failed");
    const start = beginGoogle(params.get("next"), link ? token : undefined);
    const response = NextResponse.redirect(start.url, { status: 303, headers });
    response.cookies.set(GOOGLE_COOKIE, start.binding, {
      path: "/auth/google", maxAge: GOOGLE_ATTEMPT_SECONDS, httpOnly: true,
      sameSite: "lax", secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    const reason = error instanceof GoogleError ? error.reason : "failed";
    const location = link && reason === "config" ? "/member?google=config" : "/login?googleError=" + reason;
    return new Response(null, { status: 303, headers: { ...headers, Location: location } });
  }
}
