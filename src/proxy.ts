import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, canAccessDashboardPath, canAccessPortalPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { toPortalHref } from "@/lib/portal/routes";
import { resolveSession } from "@/lib/server/auth";

export function proxy(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? resolveSession(token) : null;
  if (!session) {
    const url = new URL("/login", process.env.APP_BASE_URL || request.url);
    url.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }
  if (request.nextUrl.pathname.startsWith("/dashboard") && !canAccessDashboardPath(session, request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL(getDefaultRedirectForSession(session), process.env.APP_BASE_URL || request.url));
  }
  if (request.nextUrl.pathname.startsWith('/portal') && !canAccessPortalPath(session,request.nextUrl.pathname)) {
    // A URL never grants additional access: return unauthorized requests to home.
    if(request.nextUrl.pathname!=='/portal')return NextResponse.redirect(new URL('/portal',process.env.APP_BASE_URL || request.url));
  }
  const canonical=toPortalHref(request.nextUrl.pathname+request.nextUrl.search);
  if(canonical!==request.nextUrl.pathname+request.nextUrl.search) return NextResponse.redirect(new URL(canonical,process.env.APP_BASE_URL || request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/member/:path*", "/portal/:path*", "/empreendedores/meus-negocios"] };
