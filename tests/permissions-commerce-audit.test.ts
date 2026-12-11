import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import { closeDatabase, run } from "../src/lib/server/db";
import { createSession, resolveSession, revokeSession } from "../src/lib/server/auth";
import { executeCommerceAction as act, getCommerceSnapshot as view, getPublicCommerceSnapshot as catalog, checkout } from "../src/lib/server/commerce";
import { executeActivityAction as activity } from "../src/lib/server/activities";
import { getBroadcastDocument, getLandingDocument, requireLandingAdmin, saveLanding } from "../src/lib/server/landing";
import { landingDefaults } from "../src/lib/landing/defaults";
import type { AppUserRole } from "../src/lib/auth/session";

// Audit characterization: assertions record current enforcement, including explicitly named policy gaps.
const roles: AppUserRole[] = ["admin", "ministries_general_leader", "ministry_leader", "ministry_subleader", "cell_leader", "cells_general_leader", "network_coordinator", "ebd_teacher", "store_manager", "member_common"];
let original: string | undefined, admin: string;
function account(id: string, assigned: AppUserRole[]) {
  run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)", id, id, `${id}@example.test`, JSON.stringify(assigned));
  return createSession(id);
}
beforeEach(() => { closeDatabase(); original = process.env.COMMUNITY_DB_PATH; process.env.COMMUNITY_DB_PATH = ":memory:"; admin = account("admin", ["admin"]); });
afterEach(() => { closeDatabase(); if (original === undefined) delete process.env.COMMUNITY_DB_PATH; else process.env.COMMUNITY_DB_PATH = original; });
const business = { name: "Business", category: "Services", description: "Description", status: "published" };
function verify(id: string, churchMember = true, entrepreneurVerified = false) { return act(admin, "membership.verify", { id, churchMember, entrepreneurVerified }); }
function product() { return act(admin, "product.save", { product: { name: "Book", category: "Books", priceCents: 100, stock: 100 } }).data.products[0]; }
function cart(items: unknown[]) { return { requestId: randomUUID(), name: "Guest", email: "guest@example.test", phone: "21987654321", notes: "", items }; }
function event(admission: string) { return activity(admin, "event.save", { event: { title: admission, location: "Church", status: "published", admission, capacity: 100, priceCents: admission === "free" ? 0 : 100, startAt: new Date(Date.now() + 60000).toISOString(), endAt: new Date(Date.now() + 7200000).toISOString() } }).data.events.find(item => item.title === admission)!; }
function allowed(expected: boolean, action: () => unknown) { if (expected) action(); else assert.throws(action, { status: 403 }); }
test("commerce/settings exhaustive cumulative matrix: all 1023 nonempty role subsets", () => {
  const token = account("subject", ["member_common"]), other = account("other", ["member_common"]);
  const p = product(), items = [{ kind: "product", productId: p.id, mode: "stock", quantity: 1 }];
  const own = checkout(token, cart(items)), foreign = checkout(other, cart(items)), guest = checkout(null, cart(items));
  let checked = 0;
  for (let mask = 1; mask < (1 << roles.length); mask++) {
    const assigned = roles.filter((_, bit) => mask & (1 << bit));
    run("UPDATE members SET roles=?,churchMember=0,entrepreneurVerified=0 WHERE id='subject'", JSON.stringify(assigned));
    const isAdmin = assigned.includes("admin"), store = isAdmin || assigned.includes("store_manager");
    const snapshot = view(token), label = assigned.join("+");
    assert.equal(snapshot.viewer?.canManageStore, store, label);
    assert.equal(snapshot.viewer?.admin, isAdmin, label);
    assert.equal(snapshot.viewer?.canManageEvents, assigned.some(role => ["admin", "ministries_general_leader", "ministry_leader", "cells_general_leader", "network_coordinator", "ebd_teacher"].includes(role)), label);
    assert.deepEqual(snapshot.orders.map(order => order.id).sort(), (store ? [own.order.id, foreign.order.id, guest.order.id] : [own.order.id]).sort(), label);
    for (const order of snapshot.orders) assert.equal(order.pickupCode, order.memberId === "subject" ? own.order.pickupCode : "", label);
    assert.deepEqual(view(token, "member").orders.map(order => order.id), [own.order.id], label);
    assert.equal(view(token, "member").viewer?.canManageStore, false, label);
    allowed(store, () => act(token, "product.save", { product: { id: p.id, name: "Item" } }));
    allowed(isAdmin, () => act(token, "membership.verify", { id: "subject", churchMember: true, entrepreneurVerified: false }));
    allowed(isAdmin, () => requireLandingAdmin(token));
    allowed(isAdmin, () => saveLanding(token, { revision: getLandingDocument().revision, settings: landingDefaults }));
    allowed(isAdmin, () => getBroadcastDocument(token));
    assert.equal(Boolean(resolveSession(token)?.canManageBroadcast), false, "a role alone is not a subgroup assignment: " + label);
    if (!isAdmin) { assert.deepEqual(snapshot.people, [], label); assert.deepEqual(snapshot.entrepreneurRequests, [], label); }
    else assert.equal(snapshot.people.length, 3, label);
    checked++;
  }
  assert.equal(checked, 1023);
});

test("public purchases, independent church verification and foreign order cancellation", () => {
  const member = account("buyer", ["member_common"]), other = account("other", ["member_common"]), manager = account("manager", ["store_manager"]);
  const p = product(), line = { kind: "product", productId: p.id, mode: "stock", quantity: 1 };
  const guest = checkout(null, cart([line]));
  assert.equal(guest.order.memberId, null);
  assert.equal(view(member).orders.length, 0);
  assert.equal(view(manager).orders[0].pickupCode, "");
  const own = checkout(member, cart([line]));
  assert.throws(() => act(other, "order.cancel", { id: own.order.id }), { status: 403 });
  act(member, "order.cancel", { id: own.order.id });
  act(manager, "order.cancel", { id: guest.order.id });
  for (const admission of ["free", "paid_public"]) assert.equal(checkout(null, cart([{ kind: "event", eventId: event(admission).id, quantity: 1 }])).tickets.length, 1);
  const members = event("paid_members"), ticket = [{ kind: "event", eventId: members.id, quantity: 1 }];
  assert.throws(() => checkout(null, cart(ticket)), { status: 403 });
  assert.throws(() => checkout(member, cart(ticket)), { status: 403 });
  verify("buyer"); assert.equal(checkout(member, cart(ticket)).tickets.length, 1);
  verify("buyer", false); assert.throws(() => checkout(member, cart(ticket)), { status: 403 });
});

test("verified entrepreneurs publish immediately, cannot alter foreign IDs, and lose publication privileges live", () => {
  const owner = account("owner", ["member_common"]), other = account("other", ["store_manager"]);
  assert.throws(() => act(owner, "enterprise.save", { enterprise: business }), { status: 403 });
  verify("owner", true, true); verify("other", true, true);
  const listing = act(owner, "enterprise.save", { enterprise: business }).data.ownEnterprises[0];
  assert.equal(listing.status, "published");
  assert.equal(catalog().enterprises.length, 0);
  assert.equal(view(other, "member").enterprises[0].id, listing.id);
  assert.equal(view(other, "member").enterprises[0].ownerId, "");
  assert.throws(() => act(other, "enterprise.save", { enterprise: { ...business, id: listing.id } }), { status: 403 });
  assert.throws(() => act(other, "enterprise.archive", { id: listing.id }), { status: 403 });
  assert.throws(() => act(owner, "enterprise.save", { enterprise: { ...business, ownerId: "other" } }), { status: 403 });
  verify("owner", true, false);
  assert.equal(view(other).enterprises.length, 0);
  assert.throws(() => act(owner, "enterprise.save", { enterprise: { id: listing.id, name: "Changed" } }), { status: 403 });
  verify("owner", true, true); act(owner, "enterprise.archive", { id: listing.id });
  assert.throws(() => act(owner, "enterprise.save", { enterprise: { id: listing.id, status: "published" } }), { status: 403 });
});

function broadcastFixture() {
  const operator = account("operator", ["member_common"]), unrelated = account("unrelated", ["ministry_subleader"]);
  run("INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES('ministry','Media','','admin','[]')");
  run("INSERT INTO ministry_groups(id,ministryId,name,leaderId) VALUES('broadcast','ministry','Broadcast','admin'),('other','ministry','Other','admin')");
  run("INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES('operator-v','ministry','operator','Operator',1),('other-v','ministry','unrelated','Operator',1)");
  run("INSERT INTO ministry_group_members(groupId,memberId) VALUES('broadcast','operator'),('other','unrelated')");
  saveLanding(admin, { revision: getLandingDocument().revision, settings: { ...landingDefaults, broadcastGroupId: "broadcast" } });
  return { operator, unrelated };
}
test("broadcast capabilities derive from exact active assignments and reject forged claims", () => {
  const { operator, unrelated } = broadcastFixture();
  assert.equal(resolveSession(operator)?.canManageBroadcast, true);
  assert.equal(Boolean(resolveSession(unrelated)?.canManageBroadcast), false);
  getBroadcastDocument(operator);
  assert.throws(() => getBroadcastDocument(unrelated), { status: 403 });
  assert.throws(() => requireLandingAdmin(operator), { status: 403 });
  const forged = { ...resolveSession(unrelated), roles: ["admin"], canManageBroadcast: true } as unknown as string;
  assert.throws(() => getBroadcastDocument(forged), { status: 401 });
  assert.throws(() => act(forged, "membership.verify", { id: "operator", churchMember: true }), { status: 401 });
  run("DELETE FROM ministry_group_members WHERE groupId='broadcast' AND memberId='operator'");
  assert.equal(Boolean(resolveSession(operator)?.canManageBroadcast), false);
  assert.throws(() => getBroadcastDocument(operator), { status: 403 });
});
for (const [label, sql] of [
  ["inactive volunteer", "UPDATE ministry_volunteers SET active=0 WHERE memberId='operator'"],
  ["archived subgroup", "UPDATE ministry_groups SET archived=1 WHERE id='broadcast'"],
  ["archived ministry", "UPDATE act_ministries SET archived=1 WHERE id='ministry'"],
  ["unapproved account", "UPDATE members SET approved=0 WHERE id='operator'"],
  ["archived account", "UPDATE members SET archived=1 WHERE id='operator'"],
] as const) test(`broadcast live revocation: ${label}`, () => {
  const { operator } = broadcastFixture(); assert.equal(resolveSession(operator)?.canManageBroadcast, true); run(sql);
  assert.equal(Boolean(resolveSession(operator)?.canManageBroadcast), false);
  assert.throws(() => getBroadcastDocument(operator), { status: label === "archived account" ? 401 : 403 });
});

test("store and settings privileges revalidate changed roles, approval, revoked tokens and archived accounts", () => {
  const token = account("subject", ["admin", "store_manager"]);
  run("UPDATE members SET roles='[\"member_common\"]' WHERE id='subject'");
  assert.throws(() => requireLandingAdmin(token), { status: 403 });
  assert.equal(view(token).viewer?.canManageStore, false);
  run("UPDATE members SET roles='[\"admin\",\"store_manager\"]',approved=0 WHERE id='subject'");
  assert.throws(() => requireLandingAdmin(token), { status: 403 });
  assert.equal(view(token).viewer?.canManageStore, false);
  run("UPDATE members SET approved=1 WHERE id='subject'"); revokeSession(token);
  assert.throws(() => view(token), { status: 401 });
  const fresh = createSession("subject"); run("UPDATE members SET archived=1 WHERE id='subject'");
  assert.throws(() => view(fresh), { status: 401 });
});

test("policy gap characterization: unapproved but previously verified accounts retain enterprise publishing and members-only purchase", () => {
  const token = account("subject", ["member_common"]); verify("subject", true, true);
  const members = event("paid_members"); run("UPDATE members SET approved=0 WHERE id='subject'");
  assert.equal(view(token).viewer?.churchMember, true);
  assert.equal(act(token, "enterprise.save", { enterprise: business }).data.ownEnterprises[0].status, "published");
  assert.equal(checkout(token, cart([{ kind: "event", eventId: members.id, quantity: 1 }])).tickets.length, 1);
});



test("event ticket reads and check-in follow explicit responsibility with live reassignment",()=>{
  const owner = account("owner",["ebd_teacher","store_manager"]), other = account("other",["ministry_leader"]);
  const e = event("paid_public"), receipt = checkout(null,cart([{kind:"event",eventId:e.id,quantity:1}]));
  assert.equal(view(owner).tickets.length,0);
  assert.throws(()=>act(owner,"ticket.checkin",{eventId:e.id,code:receipt.tickets[0].confirmationCode}),{status:403});
  activity(admin,"event.save",{event:{id:e.id,responsibleId:"owner"}});
  assert.equal(view(owner).tickets.length,1);
  assert.equal(view(owner,"member").tickets.length,0);
  assert.equal(view(other).tickets.length,0);
  activity(admin,"event.save",{event:{id:e.id,responsibleId:"other"}});
  assert.equal(view(owner).tickets.length,0);
  assert.equal(view(other).tickets.length,1);
  assert.throws(()=>act(owner,"ticket.checkin",{eventId:e.id,code:receipt.tickets[0].confirmationCode}),{status:403});
  run("UPDATE members SET roles=? WHERE id='other'",JSON.stringify(["member_common"]));
  assert.equal(view(other).tickets.length,0);
  assert.throws(()=>act(other,"ticket.checkin",{eventId:e.id,code:receipt.tickets[0].confirmationCode}),{status:403});
});
