import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { EventRecord } from "../../activities/types";
import type { CheckoutResult, OrderReceipt, StoreProduct } from "../../commerce/types";
import { actorFromToken, code, getRow, identifier, now, type Input } from "../activities/shared";
import { one, run, transaction } from "../db";
import type { Actor } from "../records";
import {
  choice,
  CommunityError,
  count,
  emailAddress,
  field,
  object,
  phoneNumber,
  requireAccess,
  valid,
} from "../validation";
import { orderReceipt, pickupLocation } from "./snapshot";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export function getOrderReceipt(token: string): OrderReceipt {
  return transaction(() => {
    const row =
      /^[A-Za-z0-9_-]{43}$/.test(token) &&
      one<{ id: string }>("SELECT id FROM store_orders WHERE receiptHash=?", hash(token));
    if (!row) throw new CommunityError("Recibo não encontrado.", 404);
    return orderReceipt(row.id);
  }, "read");
}
function reserveProduct(orderId: string, line: Input) {
  const p = getRow<StoreProduct>("store_products", identifier(line.productId));
  valid(!p.archived, "Produto indisponível.");
  const quantity = count(line.quantity, "a quantidade");
  const mode = choice(line.mode, ["stock", "preorder"] as const, "o tipo de pedido");
  valid(
    !one("SELECT 1 FROM store_items WHERE orderId=? AND productId=? AND mode=?", orderId, p.id, mode),
    "Agrupe a quantidade do mesmo produto em uma linha.",
  );
  let rules = "",
    estimate: string | null = null,
    version: number | null = null;
  if (mode === "stock") {
    valid(
      run("UPDATE store_products SET stock=stock-? WHERE id=? AND stock>=?", quantity, p.id, quantity)
        .changes,
      "Estoque insuficiente.",
    );
  } else {
    valid(
      p.preorderEnabled && (!p.preorderDeadline || p.preorderDeadline >= now()),
      "Encomendas encerradas.",
    );
    valid(line.acceptedRulesVersion === p.rulesVersion, "Confira e aceite as regras atuais da encomenda.");
    valid(quantity >= p.preorderMinQty && quantity <= p.preorderMaxQty, "Revise a quantidade da encomenda.");
    valid(
      run(
        `UPDATE store_products SET preorderReserved=preorderReserved+? WHERE id=? AND preorderCapacity-preorderReserved>=?`,
        quantity,
        p.id,
        quantity,
      ).changes,
      "Capacidade de encomendas insuficiente.",
    );
    rules = p.preorderRules;
    version = p.rulesVersion;
    estimate = new Date(Date.now() + p.preorderLeadDays * 86400000).toISOString();
  }
  run(
    `INSERT INTO store_items(id,orderId,kind,productId,name,mode,quantity,unitPriceCents,rulesSnapshot,acceptedRulesVersion,estimatedPickupAt)
    VALUES(?,?,'product',?,?,?,?,?,?,?,?)`,
    randomUUID(),
    orderId,
    p.id,
    p.name,
    mode,
    quantity,
    p.priceCents,
    rules,
    version,
    estimate,
  );
  return p.priceCents * quantity;
}
function reserveTicket(orderId: string, line: Input, actor: Actor | null, name: string, email: string) {
  valid(line.quantity === 1, "Selecione uma participação por pessoa e evento.");
  const e = getRow<EventRecord>("act_events", identifier(line.eventId));
  valid(
    e.status === "published" && e.endAt > now() && (e.visibility === "public" || actor),
    "Evento indisponível.",
  );
  if (e.admission === "paid_members") requireAccess(actor?.member.churchMember);
  const participant = actor?.member.name ?? name,
    attendeeEmail = actor?.member.email ?? email,
    memberId = actor?.id ?? null;
  const duplicate = one(
    `SELECT 1 FROM commerce_tickets WHERE eventId=? AND (memberId=? OR email=?) AND status<>'cancelled'
    UNION ALL SELECT 1 FROM event_registrations r JOIN members m ON m.id=r.memberId WHERE eventId=? AND
    (r.memberId=? OR m.email=?) AND r.status<>'cancelled' LIMIT 1`,
    e.id,
    memberId,
    attendeeEmail,
    e.id,
    memberId,
    attendeeEmail,
  );
  valid(!duplicate, "Não foi possível reservar outra participação para este evento.");
  const occupied = one<{ occupied: number }>(
    "SELECT occupied FROM event_occupancy WHERE id=?",
    e.id,
  )!.occupied;
  valid(occupied < e.capacity, "Vagas esgotadas.");
  const price = e.priceCents ?? 0;
  run(
    `INSERT INTO store_items(id,orderId,kind,eventId,name,mode,quantity,unitPriceCents,rulesSnapshot)
    VALUES(?,?,'event',?,?,'ticket',1,?,'')`,
    randomUUID(),
    orderId,
    e.id,
    e.title,
    price,
  );
  run(
    `INSERT INTO commerce_tickets(id,orderId,eventId,eventTitle,participantName,memberId,email,status,confirmationCode)
    VALUES(?,?,?,?,?,?,?,?,?)`,
    randomUUID(),
    orderId,
    e.id,
    e.title,
    participant,
    memberId,
    attendeeEmail,
    e.admission === "free" ? "confirmed" : "reserved",
    code(),
  );
  return price;
}
export function checkout(credential: string | null, input: unknown): CheckoutResult {
  return transaction(() => {
    const actor = credential === null ? null : actorFromToken(credential);
    const p = object(input);
    const requestId = field(p.requestId, "identificador da solicitação", true, 100);
    const suppliedToken = p.receiptToken;
    valid(suppliedToken === undefined || (typeof suppliedToken === "string" && /^[A-Za-z0-9_-]{43}$/.test(suppliedToken)), "Token de acompanhamento inválido.");
    const existing = one<{ id: string; receiptHash: string; memberId: string | null }>("SELECT id,receiptHash,memberId FROM store_orders WHERE requestId=?", requestId);
    if (existing) {
      if (typeof suppliedToken !== "string" || hash(suppliedToken) !== existing.receiptHash || existing.memberId !== (actor?.id ?? null)) throw new CommunityError("Esta solicitação já foi recebida.", 409);
      const receipt = orderReceipt(existing.id);
      const sameLines = Array.isArray(p.items) && p.items.length === receipt.order.items.length && p.items.every(raw => {
        const line = object(raw);
        return receipt.order.items.some(item => item.kind === line.kind && item.quantity === line.quantity &&
          (item.kind === "event" ? item.eventId === line.eventId : item.productId === line.productId && item.mode === line.mode));
      });
      valid(sameLines && receipt.order.customerName === field(p.name, "nome", true) && receipt.order.customerEmail === emailAddress(p.email) && receipt.order.customerPhone === phoneNumber(p.phone, true) && receipt.order.notes === field(p.notes ?? "", "observações", false, 3000), "Esta tentativa já corresponde a outro conteúdo. Consulte o pedido recebido antes de iniciar outro.");
      return { ...receipt, accessToken: suppliedToken, message: "Pedido já recebido. Acompanhamento recuperado." };
    }
    const name = field(p.name, "nome", true),
      email = emailAddress(p.email),
      phone = phoneNumber(p.phone, true);
    const notes = field(p.notes ?? "", "observações", false, 3000);
    valid(Array.isArray(p.items) && p.items.length > 0 && p.items.length <= 50, "Envie de 1 a 50 itens.");
    const id = randomUUID(),
      token = typeof suppliedToken === "string" ? suppliedToken : randomBytes(32).toString("base64url");
    run(
      `INSERT INTO store_orders(id,requestId,receiptHash,code,memberId,customerName,customerEmail,customerPhone,notes,
      totalCents,status,createdAt,pickupInstructions,pickupCode) VALUES(?,?,?,?,?,?,?,?,?,0,'requested',?,?,?)`,
      id,
      requestId,
      hash(token),
      code(),
      actor?.id ?? null,
      name,
      email,
      phone,
      notes,
      now(),
      pickupLocation(),
      code(),
    );
    let total = 0;
    for (const raw of p.items) {
      const line = object(raw),
        kind = choice(line.kind, ["product", "event"], "o tipo de item");
      total += kind === "product" ? reserveProduct(id, line) : reserveTicket(id, line, actor, name, email);
    }
    valid(Number.isSafeInteger(total), "Valor do pedido acima do limite.");
    run("UPDATE store_orders SET totalCents=? WHERE id=?", total, id);
    return { ...orderReceipt(id), accessToken: token, message: "Pedido recebido." };
  });
}
