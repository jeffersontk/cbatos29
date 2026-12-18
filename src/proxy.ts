import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, canAccessDashboardPath, canAccessPortalPath, getDefaultRedirectForSession } from "@/lib/auth/session";
import { toPortalHref } from "@/lib/portal/routes";
import { resolveSession, renewSession } from "@/lib/server/auth";
import { sessionCookieOptions } from "@/lib/auth/session-policy";

const privateApis = new Set([
  '/api/community', '/api/activities', '/api/activities/materials', '/api/commerce', '/api/commerce/checkout',
  '/api/admin/directory-import', '/api/admin/cell-import', '/api/platform', '/api/onboarding', '/api/family/search', '/api/landing', '/api/landing/image', '/api/broadcast',
]);
function isActivity(request: NextRequest, privateApi: boolean) {
  if (!['GET','POST','PUT'].includes(request.method)) return false;
  if (request.headers.has('next-router-prefetch') || /prefetch/i.test(request.headers.get('purpose') || request.headers.get('sec-purpose') || '')) return false;
  const origin = request.headers.get('origin');
  const allowedOrigin = new URL(process.env.APP_BASE_URL || request.url).origin;
  if (origin && origin !== allowedOrigin) return false;
  if (request.method !== 'GET' && !origin) return false;
  if (privateApi && request.headers.get('sec-fetch-site') === 'cross-site') return false;
  return true;
}

export function proxy(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? resolveSession(token) : null;
  const pathname = request.nextUrl.pathname;
  const api = pathname.startsWith('/api/');
  const privateApi = privateApis.has(pathname) || pathname.startsWith('/api/activities/materials/');
  const finish = (response: NextResponse) => {
    if (!token || !session || (api && !privateApi) || !isActivity(request,privateApi)) return response;
    const renewal = renewSession(token);
    if (renewal) {
      response.cookies.set(AUTH_COOKIE_NAME, token, { ...sessionCookieOptions(), expires: new Date(renewal.expiresAt) });
      response.headers.set('Cache-Control','private, no-store');
    }
    return response;
  };
  // APIs retain their own authentication/authorization and status codes (401/403).
  if (api) return finish(NextResponse.next());
  if (!session) {
    const url = new URL("/login", process.env.APP_BASE_URL || request.url);
    url.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }
  if (request.nextUrl.pathname.startsWith("/dashboard") && !canAccessDashboardPath(session, request.nextUrl.pathname)) {
    return finish(NextResponse.redirect(new URL(getDefaultRedirectForSession(session), process.env.APP_BASE_URL || request.url)));
  }
  if (request.nextUrl.pathname.startsWith('/portal') && !canAccessPortalPath(session,request.nextUrl.pathname)) {
    // A URL never grants additional access: return unauthorized requests to home.
    if(request.nextUrl.pathname!=='/portal')return finish(NextResponse.redirect(new URL('/portal',process.env.APP_BASE_URL || request.url)));
  }
  const canonical=toPortalHref(request.nextUrl.pathname+request.nextUrl.search);
  if(canonical!==request.nextUrl.pathname+request.nextUrl.search) return finish(NextResponse.redirect(new URL(canonical,process.env.APP_BASE_URL || request.url)));
  return finish(NextResponse.next());
}

export const config = { matcher: ["/dashboard/:path*", "/member/:path*", "/portal/:path*", "/empreendedores/meus-negocios", "/api/:path*"] };
