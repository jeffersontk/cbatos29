import {toPortalHref} from "../src/lib/portal/routes";
import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeRedirectPath, hasMemberPortalAccess, canAccessDashboardPath, getDefaultRedirectForSession, resolveRedirectPath, managementRoles } from "../src/lib/auth/session";
import type { AppSession } from "../src/lib/auth/session";

test("redirect only accepts internal paths without backslashes or control characters", () => {
  for (const path of ["https://outside.test", "//outside.test", "/\\outside.test", "/\nmalicious", "/%5coutside.test", "/%2f%2foutside.test"]) {
    assert.equal(sanitizeRedirectPath(path, "/member"), "/member", path);
  }
  assert.equal(sanitizeRedirectPath("/member?tab=family", "/"), "/member?tab=family");
});

test("store manager gets store management without pastoral, financial or event management", () => {
  const store = { memberId: "store", name: "Loja", email: "store@example.test", source: "imported", roles: ["store_manager"] } as AppSession;
  assert.equal(canAccessDashboardPath(store, "/dashboard/store"), true);
  assert.equal(canAccessDashboardPath(store, "/dashboard"), false);
  for (const path of ["/dashboard/members", "/dashboard/events", "/dashboard/finance", "/dashboard/entrepreneurs", "/dashboard/ebd", "/dashboard/cells"]) assert.equal(canAccessDashboardPath(store, path), false, path);
});

test("leaders with a persisted member account can use their own portal", () => {
  const leader = { memberId: "leader", name: "Leader", email: "leader@example.test", source: "imported" as const, roles: ["cell_leader" as const] };
  assert.equal(hasMemberPortalAccess(leader), true);
  assert.equal(canAccessDashboardPath(leader, "/dashboard/cells"), true);
  assert.equal(canAccessDashboardPath(leader, "/dashboard/finance"), false);
  assert.equal(hasMemberPortalAccess(null), false);
});

const memberSession: AppSession = {memberId:"person",name:"Pessoa",email:"p@test.test",source:"signup",roles:["member_common"]};
test("legacy overview remains admin-only; all roles start in the unified portal", () => {
 for(const role of managementRoles){const session={...memberSession,roles:[role]};assert.equal(canAccessDashboardPath(session,"/dashboard"),role==="admin",role);assert.equal(getDefaultRedirectForSession(session),"/portal",role);}
 for(const flags of [{canManageBroadcast:true},{canManageMinistries:true}]){const session={...memberSession,...flags};assert.equal(canAccessDashboardPath(session,"/dashboard"),false);assert.equal(getDefaultRedirectForSession(session),"/portal");}
});
test("cell leaders only manage cells with denied paths returning to portal",()=>{
 for(const roles of [["cell_leader"],["cell_leader","member_common"]] as AppSession["roles"][]){const session={...memberSession,roles};assert.equal(canAccessDashboardPath(session,"/dashboard/cells"),true);assert.equal(canAccessDashboardPath(session,"/dashboard/cells/example"),true);for(const path of ["/dashboard","/dashboard/members","/dashboard/events","/dashboard/calendar"]){assert.equal(canAccessDashboardPath(session,path),false,path);assert.equal(resolveRedirectPath(session,path),"/portal",path);}}
});
test("cumulative teacher role retains explicit module access",()=>{
 const teacher={...memberSession,roles:["cell_leader","ebd_teacher"] as AppSession["roles"]};
 for(const path of ["/dashboard/ebd","/dashboard/events","/dashboard/calendar"]){assert.equal(canAccessDashboardPath(teacher,path),true,path);assert.equal(resolveRedirectPath(teacher,path),toPortalHref(path));}
 assert.equal(canAccessDashboardPath(teacher,"/dashboard/members"),false);assert.equal(resolveRedirectPath(teacher,"/dashboard"),"/portal");
});
