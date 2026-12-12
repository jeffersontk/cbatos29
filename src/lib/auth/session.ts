import {resolvePortalRoute, toPortalHref} from '../portal/routes';

export type AppUserRole =
  | "admin"
  | "ministries_general_leader"
  | "ministry_leader"
  | "ministry_subleader"
  | "cell_leader"
  | "cells_general_leader"
  | "network_coordinator"
  | "ebd_teacher"
  | "store_manager"
  | "member_common";

export type SessionSource = "imported" | "signup" | "staff";

export interface AppSession {
  canManageBroadcast?:boolean;
  canManageMinistries?:boolean;
  roles: AppUserRole[];
  memberId?: string;
  name: string;
  email: string;
  source: SessionSource;
}

export const AUTH_COOKIE_NAME = "cb_atos29_session";

export const managementRoles: AppUserRole[] = [
  "cells_general_leader", "network_coordinator",
  "admin",
  "ministries_general_leader",
  "ministry_leader",
  "ministry_subleader",
  "cell_leader",
  "ebd_teacher",
  "store_manager",
];

const rolePriority: AppUserRole[] = [
  "admin",
  "ministries_general_leader",
  "cells_general_leader", "network_coordinator",
  "ministry_leader",
  "cell_leader",
  "ebd_teacher",
  "ministry_subleader",
  "store_manager",
  "member_common",
];

const dashboardRouteRules: Array<{ prefix: string; roles: AppUserRole[] }> = [
  { prefix: "/dashboard/landing", roles: ["admin"] },
  { prefix: "/dashboard/finance", roles: ["admin"] },
  { prefix: "/dashboard/communication", roles: ["admin", "ministry_leader"] },
  { prefix: "/dashboard/store", roles: ["admin", "store_manager"] },
  { prefix: "/dashboard/entrepreneurs", roles: ["admin"] },
  { prefix: "/dashboard/ministries", roles: ["admin", "ministries_general_leader", "ministry_leader", "ministry_subleader"] },
  { prefix: "/dashboard/members", roles: ["admin", "cells_general_leader", "network_coordinator"] },
  { prefix: "/dashboard/ebd", roles: ["admin", "ebd_teacher"] },
  { prefix: "/dashboard/events", roles: ["admin", "ministry_leader", "ebd_teacher", "cells_general_leader", "network_coordinator"] },
  { prefix: "/dashboard/cells", roles: ["admin", "cell_leader", "cells_general_leader", "network_coordinator"] },
  { prefix: "/dashboard/calendar", roles: managementRoles.filter(role => role !== "cell_leader") },
  { prefix: "/dashboard", roles: ["admin"] },
];

export function normalizeRoles(roles: AppUserRole[]) {
  return Array.from(new Set(roles));
}

export function encodeAuthSession(session: AppSession) {
  return encodeURIComponent(
    JSON.stringify({
      ...session,
      roles: normalizeRoles(session.roles),
    }),
  );
}

export function decodeAuthSession(value?: string | null): AppSession | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as Partial<AppSession>;

    if (!parsed.name || !parsed.email || !parsed.source || !Array.isArray(parsed.roles)) {
      return null;
    }

    const roles = parsed.roles.filter((role): role is AppUserRole => rolePriority.includes(role as AppUserRole));

    if (!roles.length) {
      return null;
    }

    return {
      roles: normalizeRoles(roles),
      memberId: parsed.memberId,
      name: parsed.name,
      email: parsed.email,
      source: parsed.source,
    };
  } catch {
    return null;
  }
}

export function hasAnyRole(session: Pick<AppSession, "roles"> | null, roles: AppUserRole[]) {
  if (!session) {
    return false;
  }

  return roles.some((role) => session.roles.includes(role) || (role === "ministry_leader" && session.roles.includes("ministries_general_leader")));
}

export function hasDashboardAccess(session: AppSession | null) {
  return hasAnyRole(session, managementRoles) || !!session?.canManageBroadcast || !!session?.canManageMinistries;
}

export function hasMemberPortalAccess(session: AppSession | null) {
  if (!session) {
    return false;
  }

  return Boolean(session.memberId);
}

export function getPrimaryRole(roles: AppUserRole[]) {
  return rolePriority.find((role) => roles.includes(role)) ?? "member_common";
}

export function getRoleLabel(role: AppUserRole) {
  switch (role) {
    case "ministries_general_leader": return "Liderança geral dos ministérios";
    case "cells_general_leader": return "Liderança geral das células";
    case "network_coordinator": return "Coordenação de rede";
    case "store_manager":
      return "Responsável pela loja";
    case "admin":
      return "Admin";
    case "ministry_leader":
      return "Lider de ministerio";
    case "ministry_subleader":
      return "Sublider de ministerio";
    case "cell_leader":
      return "Lider de celula";
    case "ebd_teacher":
      return "Professor da EBD";
    default:
      return "Membro comum";
  }
}

export function getRoleLabels(roles: AppUserRole[]) {
  return normalizeRoles(roles).map(getRoleLabel);
}

export function canAccessDashboardPath(session: AppSession | null, pathname: string) {
  pathname=pathname.split(/[?#]/)[0];
  if(pathname.startsWith('/portal')){
    const route=resolvePortalRoute(pathname);
    if(!route?.source.startsWith('/dashboard'))return false;
    pathname=route.source;
  }
  if(pathname==="/dashboard/transmission" || pathname.startsWith("/dashboard/transmission/")) return !!session && (session.roles.includes("admin") || !!session.canManageBroadcast);
  if((pathname==="/dashboard/ministries" || pathname.startsWith("/dashboard/ministries/")) && session?.canManageMinistries) return true;
  if (!hasDashboardAccess(session)) {
    return false;
  }

  const rule = [...dashboardRouteRules]
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`));

  if (!rule) {
    return false;
  }

  return hasAnyRole(session, rule.roles);
}

export function getDefaultRedirectForSession(session: AppSession) {
  void session;
  return "/portal";
}

export function canAccessPortalPath(session: AppSession | null, pathname: string) {
  if(!session)return false;
  const route=resolvePortalRoute(pathname);
  if(!route)return false;
  return route.source.startsWith('/dashboard') ? canAccessDashboardPath(session,route.source) : hasMemberPortalAccess(session);
}

export function sanitizeRedirectPath(path: FormDataEntryValue | string | null | undefined, fallback: string) {
  if (typeof path !== "string") return fallback;
  let decoded: string;
  try { decoded = decodeURIComponent(path); } catch { return fallback; }
  if (!decoded.startsWith("/") || decoded.startsWith("//") || /[\\\x00-\x1f\x7f]/.test(decoded)) {
    return fallback;
  }

  return path;
}

export function resolveRedirectPath(session: AppSession, requestedPath: FormDataEntryValue | string | null | undefined) {
  const fallback = getDefaultRedirectForSession(session);
  const sanitized = sanitizeRedirectPath(requestedPath, fallback);

  if (sanitized === "/") {
    return fallback;
  }

  if (sanitized.startsWith("/dashboard") && !canAccessDashboardPath(session, sanitized)) {
    return fallback;
  }

  if (sanitized.startsWith("/member") && !hasMemberPortalAccess(session)) {
    return fallback;
  }

  const canonical = toPortalHref(sanitized);
  if(canonical.startsWith('/portal') && !canAccessPortalPath(session,canonical))return fallback;
  return canonical;
}
