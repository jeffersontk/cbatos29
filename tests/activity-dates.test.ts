import assert from "node:assert/strict";
import test from "node:test";
import { isoFromLocal, localFromIso } from "../src/lib/activities/dates";

test("activity dates preserve São Paulo wall time independently of server timezone", () => {
  assert.equal(isoFromLocal("2026-12-25T09:30"), "2026-12-25T12:30:00.000Z");
  assert.equal(localFromIso("2026-12-25T12:30:00.000Z"), "2026-12-25T09:30");
  assert.equal(localFromIso(isoFromLocal("2028-02-29T23:30")), "2028-02-29T23:30");
});

test("invalid and incomplete dates cannot silently normalize into another date", () => {
  for (const value of ["", "2026-02-30T10:00", "2026-13-01T10:00", "2026-12-01T25:00", "2026-12-01", "bad"]) assert.equal(isoFromLocal(value), "", value);
  assert.equal(localFromIso("bad"), "");
});
