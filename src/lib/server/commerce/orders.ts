import { canManageEvent } from "../activities/event-access";
import type { EventRecord } from "../../activities/types";
import type { CommerceTicket, StoreOrder, StoreOrderItem } from "../../commerce/types";
import { eventManager, getRow, identifier, now, type Input } from "../activities/shared";
import { all, one, run } from "../db";
import type { Actor } from "../records";
import { field, requireAccess, valid } from "../validation";
import { managesStore } from "./snapshot";

export function cancelOrder(actor: Actor, p: Input) {
  const order = getRow<StoreOrder>("store_orders", identifier(p.id));
  requireAccess(managesStore(actor) || (order.memberId === actor.id && order.status === "requested"));
  valid(order.status !== "cancelled" && order.status !== "collected", "O pedido já foi encerrado.");
  valid(
    !one("SELECT 1 FROM commerce_tickets WHERE orderId=? AND checkedInAt IS NOT NULL", order.id),
    "Este pedido contém participação já utilizada.",
  );
  for (const item of all<StoreOrderItem>(
    "SELECT * FROM store_items WHERE orderId=? AND kind='product'",
    order.id,
  )) {
    if (item.mode === "stock")
      run("UPDATE store_products SET stock=stock+? WHERE id=?", item.quantity, item.productId);
    else
      run(
        "UPDATE store_products SET preorderReserved=preorderReserved-? WHERE id=?",
        item.quantity,
        item.productId,
      );
  }
  run("UPDATE commerce_tickets SET status='cancelled' WHERE orderId=? AND status<>'cancelled'", order.id);
  run("UPDATE store_orders SET status='cancelled' WHERE id=?", order.id);
  return order.id;
}
const nextStatus: Partial<Record<StoreOrder["status"], StoreOrder["status"]>> = {
  requested: "confirmed",
  confirmed: "preparing",
  preparing: "ready",
  ready: "collected",
};
export function updateOrder(actor: Actor, p: Input) {
  requireAccess(managesStore(actor));
  const order = getRow<StoreOrder>("store_orders", identifier(p.id));
  const next = nextStatus[order.status];
  const hasProducts = !!one("SELECT 1 FROM store_items WHERE orderId=? AND kind='product'", order.id);
  valid(hasProducts || p.status === "confirmed", "Pedidos apenas de eventos terminam na confirmação.");
  valid(
    next && (p.status === next || (p.status === order.status && p.pickupInstructions !== undefined)),
    "Esta alteração de status não é permitida.",
  );
  if (p.status === "collected") {
    valid(
      field(p.pickupCode, "código de retirada", true, 40).toUpperCase() === order.pickupCode,
      "Código de retirada inválido.",
    );
  }
  if (order.status === "requested" && p.status === "confirmed") {
    const ineligible = one(
      `SELECT 1 FROM commerce_tickets t JOIN act_events e ON e.id=t.eventId LEFT JOIN members m ON m.id=t.memberId
      WHERE t.orderId=? AND t.status='reserved' AND
      (e.status<>'published' OR e.endAt<=? OR (t.memberId IS NOT NULL AND m.archived=1)
       OR (e.admission='paid_members' AND coalesce(m.churchMember,0)<>1))`,
      order.id,
      now(),
    );
    valid(!ineligible, "Confira a vigência do evento e o vínculo do participante antes da confirmação.");
    run("UPDATE commerce_tickets SET status='confirmed' WHERE orderId=? AND status='reserved'", order.id);
  }
  const instructions = field(
    p.pickupInstructions ?? order.pickupInstructions,
    "orientações de retirada",
    false,
    3000,
  );
  const status = p.status === order.status ? order.status : next;
  run("UPDATE store_orders SET status=?,pickupInstructions=? WHERE id=?", status, instructions, order.id);
  return order.id;
}
export function checkinTicket(actor: Actor, p: Input) {
  requireAccess(eventManager(actor));
  const event = getRow<EventRecord>("act_events", identifier(p.eventId));
  requireAccess(canManageEvent(actor, event));
  const time = Date.now();
  valid(
    event.status === "published" &&
      time >= Date.parse(event.startAt) - 3600000 &&
      time <= Date.parse(event.endAt),
    "Check-in fechado.",
  );
  const ticket = one<CommerceTicket>(
    `SELECT t.* FROM commerce_tickets t LEFT JOIN members m ON m.id=t.memberId
    WHERE t.eventId=? AND t.confirmationCode=? AND t.status='confirmed' AND t.checkedInAt IS NULL
    AND (t.memberId IS NULL OR m.archived=0) AND (?<>'paid_members' OR m.churchMember=1)`,
    event.id,
    field(p.code, "código", true, 40).toUpperCase(),
    event.admission ?? "free",
  );
  valid(ticket, "Código inválido, vínculo indisponível ou check-in já realizado.");
  run("UPDATE commerce_tickets SET checkedInAt=? WHERE id=?", now(), ticket.id);
  return ticket.id;
}
