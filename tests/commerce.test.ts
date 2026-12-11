import { seedCommerceDemo } from "../scripts/lib/commerce-demo-seed";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { beforeEach, afterEach, test } from "node:test";
import { closeDatabase, run, one } from "../src/lib/server/db";
import { createSession, revokeSession } from "../src/lib/server/auth";
import { executeActivityAction as activity } from "../src/lib/server/activities";
import {
  checkout,
  executeCommerceAction as act,
  getCommerceSnapshot as view,
  getOrderReceipt as receipt,
  getPublicCommerceSnapshot as catalog,
} from "../src/lib/server/commerce";
import type { CartLine, StoreProduct } from "../src/lib/commerce/types";

let dir: string, admin: string, store: string, member: string, leader: string;
function account(id: string, role: string) {
  run(
    "INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",
    id,
    id,
    id + "@example.test",
    JSON.stringify([role]),
  );
  return createSession(id);
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "atos-commerce-"));
  process.env.COMMUNITY_DB_PATH = join(dir, "db.sqlite");
  admin = account("Admin", "admin");
  store = account("Store", "store_manager");
  member = account("Person", "member_common");
  leader = account("Leader", "ministry_leader");
});
afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});
function product(extra: Partial<StoreProduct> = {}) {
  return act(store, "product.save", {
    product: { name: "Caderno", category: "Papelaria", priceCents: 1999, stock: 2, ...extra },
  }).data.products[0];
}
const stock = (id: string, quantity = 1): CartLine => ({
  kind: "product",
  productId: id,
  quantity,
  mode: "stock",
});
const ticket = (id: string): CartLine => ({ kind: "event", eventId: id, quantity: 1 });
function cart(...items: CartLine[]) {
  return {
    requestId: randomUUID(),
    name: "Visitante",
    email: "guest@example.test",
    phone: "21987654321",
    notes: "",
    items,
  };
}
function verify(id: string, churchMember: boolean, entrepreneurVerified = false) {
  return act(admin, "membership.verify", { id, churchMember, entrepreneurVerified });
}
function event(admission = "free", capacity = 1) {
  return activity(admin, "event.save", {
    event: {
      title: "Encontro",
      location: "Templo",
      status: "published",
      admission,
      priceCents: admission === "free" ? 0 : 4500,
      capacity,
      startAt: new Date(Date.now() + 60000).toISOString(),
      endAt: new Date(Date.now() + 7200000).toISOString(),
    },
  }).data.events[0];
}

test("event-only orders finish at confirmation without physical pickup stages", () => {
  const e = event("paid_public");
  const result = checkout(null, cart(ticket(e.id)));
  act(store, "order.update", { id: result.order.id, status: "confirmed" });
  assert.throws(() => act(store, "order.update", { id: result.order.id, status: "preparing" }));
  assert.equal(receipt(result.accessToken).order.status, "confirmed");
});

test("guest reservations are atomic, token-only, idempotent and restore stock exactly once", () => {
  const p = product(),
    input = cart(stock(p.id, 2)),
    result = checkout(null, input);
  assert.equal(result.order.totalCents, 3998);
  assert.equal(result.order.memberId, null);
  assert.equal(catalog().products[0].stock, 0);
  assert.deepEqual(catalog().orders, []);
  assert.deepEqual(view(member).orders, []);
  assert.deepEqual(view(leader).orders, []);
  assert.equal(view(store).orders[0].pickupCode, "");
  assert.equal(receipt(result.accessToken).order.id, result.order.id);
  assert.ok(result.order.pickupCode);
  assert.throws(() => receipt(result.order.id));
  assert.throws(() => checkout(null, input), { status: 409 });
  assert.throws(() => checkout(null, cart(stock(p.id))));
  act(store, "order.cancel", { id: result.order.id });
  assert.throws(() => act(store, "order.cancel", { id: result.order.id }));
  assert.equal(catalog().products[0].stock, 2);
  revokeSession(member);
  assert.throws(() => checkout(member, cart(stock(p.id))), { status: 401 });
});
test("preorders enforce current rules, quantities, deadline and preserve the agreed terms", () => {
  const p = product({
    stock: 0,
    preorderEnabled: true,
    preorderRules: "Retire na secretaria.",
    preorderCapacity: 3,
    preorderMinQty: 2,
    preorderMaxQty: 3,
    preorderLeadDays: 5,
    preorderDeadline: new Date(Date.now() + 86400000).toISOString(),
  });
  const line = {
    kind: "product" as const,
    productId: p.id,
    mode: "preorder" as const,
    quantity: 2,
    acceptedRulesVersion: p.rulesVersion,
  };
  assert.throws(() => checkout(null, cart({ ...line, quantity: 1 })));
  assert.throws(() => checkout(null, cart({ ...line, acceptedRulesVersion: 0 })));
  const r = checkout(null, cart(line));
  assert.equal(r.order.items[0].rulesSnapshot, "Retire na secretaria.");
  assert.ok(r.order.items[0].estimatedPickupAt);
  assert.throws(() => checkout(null, cart(line)));
  act(store, "product.save", { product: { id: p.id, preorderRules: "Outro prazo", priceCents: 899 } });
  act(store, "order.cancel", { id: r.order.id });
  assert.equal(receipt(r.accessToken).order.totalCents, 3998);
  assert.equal(catalog().products[0].preorderReserved, 0);
  assert.throws(() => checkout(null, cart(line)));
  const expired = act(store, "product.save", {
    product: { id: p.id, preorderDeadline: new Date(Date.now() - 60000).toISOString() },
  }).data.products[0];
  assert.throws(() => checkout(null, cart({ ...line, acceptedRulesVersion: expired.rulesVersion })));
});
test("pickup requires sequential advancement and the customer's unique code", () => {
  const r = checkout(member, cart(stock(product().id)));
  const id = r.order.id;
  const update = (status: string, pickupCode?: string) =>
    act(store, "order.update", { id, status, pickupCode });
  assert.throws(() => update("ready"));
  update("confirmed");
  update("preparing");
  update("ready");
  assert.throws(() => update("collected", "wrong"));
  update("collected", r.order.pickupCode);
  assert.throws(() => act(store, "order.cancel", { id }));
  assert.equal(view(member).orders[0].status, "collected");
});
test("verified entrepreneurs publish immediately; readers, owners and moderators have distinct scopes", () => {
  const data = {
    name: "Café",
    category: "Alimentação",
    description: "Café artesanal",
    status: "published",
    website: "https://example.test",
  };
  assert.throws(() => act(member, "enterprise.save", { enterprise: data }));
  assert.throws(() =>
    act(store, "membership.verify", { id: "Person", churchMember: true, entrepreneurVerified: true }),
  );
  verify("Person", true, true);
  verify("Leader", true);
  const listing = act(member, "enterprise.save", { enterprise: data }).data.ownEnterprises[0];
  assert.equal(view(leader).enterprises[0].name, "Café");
  assert.deepEqual(catalog().enterprises, []);
  assert.equal(view(leader).enterprises[0].ownerName, "");
  assert.equal(view(leader).enterprises[0].ownerId, "");
  assert.deepEqual(view(store).people, []);
  assert.deepEqual(view(store).enterprises, []);
  assert.throws(() =>
    act(member, "enterprise.save", { enterprise: { id: listing.id, website: "javascript:alert(1)" } }),
  );
  assert.throws(() => act(leader, "enterprise.archive", { id: listing.id }));
  verify("Person", true, false);
  assert.deepEqual(view(leader).enterprises, []);
  assert.equal(view(member).ownEnterprises[0]?.id, listing.id);
  assert.throws(() => act(member, "enterprise.save", { enterprise: { id: listing.id, name: "Alterado" } }));
  verify("Person", true, true);
  act(admin, "enterprise.archive", { id: listing.id });
  assert.deepEqual(view(leader).enterprises, []);
});
test("paid admissions revalidate membership on purchase, confirmation and check-in", () => {
  const e = event("paid_members");
  assert.throws(() => activity(member, "event.register", { eventId: e.id }));
  assert.throws(() => checkout(null, cart(ticket(e.id))));
  assert.throws(() => checkout(member, cart(ticket(e.id))));
  verify("Person", true);
  const r = checkout(member, cart(ticket(e.id)));
  assert.equal(r.tickets[0].participantName, "Person");
  assert.equal(r.tickets[0].status, "reserved");
  assert.deepEqual(view(leader).tickets, []);
  activity(admin,"event.save",{event:{id:e.id,responsibleId:"Leader"}});
  assert.equal(view(leader).tickets[0].confirmationCode, "");
  assert.deepEqual(view(store).tickets, []);
  assert.throws(() => activity(admin, "event.save", { event: { id: e.id, priceCents: 150 } }));
  verify("Person", false);
  assert.throws(() => act(store, "order.update", { id: r.order.id, status: "confirmed" }));
  verify("Person", true);
  act(store, "order.update", { id: r.order.id, status: "confirmed" });
  const code = view(member).tickets[0].confirmationCode;
  assert.ok(code);
  assert.throws(() => act(store, "ticket.checkin", { eventId: e.id, code }));
  verify("Person", false);
  assert.throws(() => act(leader, "ticket.checkin", { eventId: e.id, code }));
  verify("Person", true);
  activity(admin,"event.save",{event:{id:e.id,responsibleId:"Leader"}});
  act(leader, "ticket.checkin", { eventId: e.id, code });
  assert.throws(() => act(leader, "ticket.checkin", { eventId: e.id, code }));
});
test("legacy waitlist shares free event occupancy and promotes on commerce cancellation", () => {
  const e = event();
  const r = checkout(null, cart(ticket(e.id)));
  assert.equal(r.tickets[0].status, "confirmed");
  const waiting = activity(member, "event.register", { eventId: e.id }).data;
  assert.equal(waiting.events[0].registrations, 1);
  assert.equal(waiting.registrations[0].status, "waiting");
  act(store, "order.cancel", { id: r.order.id });
  assert.equal(catalog().events[0].available, 0);
  assert.throws(() => checkout(member, cart(ticket(e.id))));
  assert.equal(
    activity(admin, "event.save", { event: { id: e.id, capacity: 2 } }).data.registrations[0].status,
    "confirmed",
  );
  const next = checkout(null, cart(ticket(e.id)));
  activity(admin, "event.cancel", { id: e.id });
  assert.equal(receipt(next.accessToken).tickets[0].status, "cancelled");
});
test("independent connections cannot buy the last stock unit or event seat twice", async () => {
  const p = product({ stock: 1 }),
    e = event("paid_public");
  const worker =
    'const {checkout}=require("./src/lib/server/commerce"); try {checkout(null,JSON.parse(process.argv[1])); console.log("reserved");} catch(e){if(!e.status)throw e;console.log("unavailable");}';
  for (const line of [stock(p.id), ticket(e.id)]) {
    const results = await Promise.all(
      [0, 1].map((i) =>
        promisify(execFile)(
          process.execPath,
          ["--import", "tsx", "-e", worker, JSON.stringify({ ...cart(line), email: i + "@example.test" })],
          { windowsHide: true },
        ),
      ),
    );
    assert.deepEqual(results.map((r) => r.stdout.trim()).sort(), ["reserved", "unavailable"]);
  }
  assert.equal(one<{ n: number }>("SELECT count(*) n FROM store_orders")!.n, 2);
});

test("receipt credentials stay out of SQLite and URL queries; malformed or oversized writes are rejected", async () => {
  const { GET: readReceipt } = await import("../src/app/api/commerce/receipt/route");
  const { POST: submit } = await import("../src/app/api/commerce/checkout/route");
  const p = product();
  const result = checkout(null, cart(stock(p.id)));
  const stored = one<Record<string, unknown>>("SELECT * FROM store_orders WHERE id=?", result.order.id)!;
  assert.ok(!Object.values(stored).includes(result.accessToken));
  assert.ok(!Object.keys(result.order).includes("receiptHash"));
  const url = "http://localhost/api/commerce/receipt";
  assert.equal(readReceipt(new Request(url + "?token=" + result.accessToken)).status, 404);
  const ok = readReceipt(new Request(url, { headers: { "X-Order-Token": result.accessToken } }));
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("cache-control")!, /no-store/);
  assert.equal((await ok.json()).order.id, result.order.id);
  const endpoint = new URL("/api/commerce/checkout", process.env.APP_BASE_URL || "http://localhost");
  for (const [origin, contentType, body, status] of [
    ["https://other.example", "application/json", "{}", 403],
    [endpoint.origin, "text/plain", "{}", 415],
    [endpoint.origin, "application/json", "x".repeat(66000), 413],
    [endpoint.origin, "application/json", "{", 400],
  ] as const) {
    const response = await submit(
      new Request(endpoint, { method: "POST", headers: { origin, "content-type": contentType }, body }),
    );
    assert.equal(response.status, status);
  }
});

test("a later invalid cart line rolls back earlier items, the receipt and the request identifier", () => {
  const p = product(),
    input = cart(stock(p.id, 2), ticket("missing"));
  assert.throws(() => checkout(null, input));
  assert.equal(catalog().products[0].stock, 2);
  assert.deepEqual(view(store).orders, []);
  const result = checkout(null, { ...input, items: [stock(p.id)] });
  assert.equal(result.order.totalCents, 1999);
});

test("a public paid admission always permits guests regardless of the old visibility setting", () => {
  const e = event();
  activity(admin, "event.save", { event: { id: e.id, visibility: "members" } });
  activity(admin, "event.save", { event: { id: e.id, admission: "paid_public", priceCents: 500 } });
  assert.equal(catalog().events[0]?.id, e.id);
  assert.equal(checkout(null, cart(ticket(e.id))).tickets[0].status, "reserved");
});

test("commerce requires the live opaque credential even when a caller supplies an account-shaped object", () => {
  const fake = {
    memberId: "Store",
    roles: ["store_manager"],
    name: "Store",
    email: "Store@example.test",
    source: "signup",
  } as unknown as string;
  assert.throws(
    () => act(fake, "product.save", { product: { name: "Inválido", category: "Outros", priceCents: 1 } }),
    { status: 401 },
  );
  assert.throws(() => view(fake), { status: 401 });
  assert.throws(() => checkout(fake, cart(stock(product().id))), { status: 401 });
});


test("business comments require church membership, obey publication visibility and preserve authorship", () => {
  act(admin,"membership.verify",{id:"Person",churchMember:true,entrepreneurVerified:true});
  const saved=act(member,"enterprise.save",{enterprise:{name:"Negócio de teste",category:"Serviços",description:"Descrição",phone:"21999998888",neighborhood:"Centro",status:"published"}},"member");
  const business=saved.data.ownEnterprises[0];
  assert.throws(()=>act(leader,"enterprise.comment",{enterpriseId:business.id,body:"Não autorizado"}));
  act(admin,"membership.verify",{id:"Leader",churchMember:true,entrepreneurVerified:false});
  const result=act(leader,"enterprise.comment",{enterpriseId:business.id,body:"Atendimento excelente"},"member");
  const comment=result.data.enterpriseComments![0];
  assert.equal(comment.authorName,"Leader");
  assert.equal(comment.canDelete,true);
  assert.equal(view(member,"member").enterpriseComments![0].canDelete,false);
  assert.equal(catalog().enterpriseComments!.length,0);
  assert.throws(()=>act(member,"enterprise.comment.remove",{id:comment.id}));
  assert.throws(()=>act(leader,"enterprise.comment",{enterpriseId:business.id,body:" "}));
  assert.throws(()=>act(leader,"enterprise.comment",{enterpriseId:business.id,body:"x".repeat(1001)}));
  act(member,"enterprise.save",{enterprise:{id:business.id,status:"draft"}});
  assert.equal(view(leader,"member").enterpriseComments!.length,0);
  assert.throws(()=>act(leader,"enterprise.comment",{enterpriseId:business.id,body:"Oculto"}));
  act(member,"enterprise.save",{enterprise:{id:business.id,status:"published"}});
  act(leader,"enterprise.comment.remove",{id:comment.id});
  assert.equal(view(member,"member").enterpriseComments!.length,0);
});

test('membro solicita empreendedor e somente administração aprova antes de publicar', () => {
  run("UPDATE members SET churchMember=1 WHERE id='Person'");
  const requested=act(member,'entrepreneur.request',{}).data;
  assert.equal(requested.viewer?.entrepreneurRequestStatus,'pending');
  act(member,'entrepreneur.request',{});
  assert.equal(view(admin).entrepreneurRequests?.length,1);
  assert.equal(view(member).entrepreneurRequests?.length,0);
  assert.equal(catalog().entrepreneurRequests?.length,0);
  assert.throws(()=>act(member,'entrepreneur.review',{id:'Person',decision:'approved'}));
  assert.throws(()=>act(member,'enterprise.save',{enterprise:{name:'Teste'}}));
  act(admin,'entrepreneur.review',{id:'Person',decision:'rejected'});
  assert.equal(view(member).viewer?.entrepreneurVerified,false);
  act(member,'entrepreneur.request',{});
  act(admin,'entrepreneur.review',{id:'Person',decision:'approved'});
  assert.equal(view(member).viewer?.entrepreneurVerified,true);
  assert.equal(view(admin).entrepreneurRequests?.length,0);
  assert.equal(act(member,'enterprise.save',{enterprise:{name:'Negócio aprovado'}}).data.ownEnterprises.length,1);
  assert.throws(()=>act(leader,'entrepreneur.request',{}));
});

test('seed comercial preserva registros, inclui fotos e não duplica dados',()=>{
  assert.deepEqual(seedCommerceDemo(),{businesses:6,products:6,events:6});
  assert.deepEqual(seedCommerceDemo(),{businesses:0,products:0,events:0});
  assert.equal(view(admin).enterprises.length,6);
  assert.ok(view(admin).enterprises.every(item=>item.imageUrl?.startsWith('/demo/')));
  assert.equal(catalog().products.length,6);
  assert.ok(catalog().events.every(item=>item.imageUrl?.startsWith('/demo/')));
});


test("a lost checkout response is recoverable only by its original bearer and reserves once", () => {
  const p = product();
  const input = { ...cart(stock(p.id)), receiptToken: "a".repeat(43) };
  const first = checkout(null, input);
  const retry = checkout(null, input);
  assert.equal(retry.order.id, first.order.id);
  assert.equal(retry.accessToken, input.receiptToken);
  assert.equal(catalog().products[0].stock, 1);
  assert.throws(() => checkout(null, { ...input, receiptToken: "b".repeat(43) }), { status: 409 });
  assert.throws(() => checkout(null, { ...input, receiptToken: undefined }), { status: 409 });
  assert.throws(() => checkout(member, input), { status: 409 });
  assert.throws(() => checkout(null, { ...input, items: [stock(p.id, 2)] }));
  assert.throws(() => receipt(input.requestId), { status: 404 });
  assert.equal(one<{ total: number }>("SELECT count(*) AS total FROM store_orders")?.total, 1);
});

test("recovering a ticket checkout after a lost response never consumes another seat", () => {
  const e = event("paid_public", 2);
  const input = { ...cart(ticket(e.id)), receiptToken: "c".repeat(43) };
  const first = checkout(null, input);
  assert.equal(checkout(null, input).tickets[0].id, first.tickets[0].id);
  assert.equal(catalog().events.find(item => item.id === e.id)?.available, 1);
});
