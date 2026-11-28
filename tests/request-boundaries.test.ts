import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../src/proxy";
import { GET as logoutGet, POST as logoutPost } from "../src/app/logout/route";

test("proxy and logout redirect to the configured LAN origin behind an internal container address", () => {
  const previous = process.env.APP_BASE_URL;
  process.env.APP_BASE_URL = "https://atos29.interno";
  try {
    const request = new NextRequest("http://0.0.0.0:3000/dashboard/members?status=active");
    const location = new URL(proxy(request).headers.get("location")!);
    assert.equal(location.origin, "https://atos29.interno");
    assert.equal(location.pathname, "/login");
    assert.equal(location.searchParams.get("next"), "/dashboard/members?status=active");
    const logout = new NextRequest("http://0.0.0.0:3000/logout", { method: "POST", headers: { Origin: "https://atos29.interno" } });
    assert.equal(logoutPost(logout).headers.get("location"), "https://atos29.interno/");
    assert.equal(logoutGet().status, 405);
    assert.equal(logoutPost(new NextRequest("http://0.0.0.0:3000/logout", { method: "POST", headers: { Origin: "https://untrusted.test" } })).status, 403);
  } finally {
    if (previous === undefined) delete process.env.APP_BASE_URL;
    else process.env.APP_BASE_URL = previous;
  }
});
