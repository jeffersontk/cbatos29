import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeRedirectPath, hasMemberPortalAccess, canAccessDashboardPath } from "../src/lib/auth/session";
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
  assert.equal(canAccessDashboardPath(store, "/dashboard"), true);
  for (const path of ["/dashboard/members", "/dashboard/events", "/dashboard/finance", "/dashboard/entrepreneurs", "/dashboard/ebd", "/dashboard/cells"]) assert.equal(canAccessDashboardPath(store, path), false, path);
});

test("leaders with a persisted member account can use their own portal", () => {
  const leader = { memberId: "leader", name: "Leader", email: "leader@example.test", source: "imported" as const, roles: ["cell_leader" as const] };
  assert.equal(hasMemberPortalAccess(leader), true);
  assert.equal(canAccessDashboardPath(leader, "/dashboard/cells"), true);
  assert.equal(canAccessDashboardPath(leader, "/dashboard/finance"), false);
  assert.equal(hasMemberPortalAccess(null), false);
});
