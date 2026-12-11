import type {
  CommerceEvent,
  CommerceSnapshot,
  CommerceTicket,
  Enterprise,
  OrderReceipt,
  StoreOrder,
  StoreOrderItem,
  StoreProduct,
  VerificationPerson,
} from "../../commerce/types";
import { managedEventIds } from "../activities/event-access";
import { churchProfile } from "../../platform/data";
import { eventManager, hasRole, now } from "../activities/shared";
import { all, one } from "../db";
import type { Actor } from "../records";

export const managesStore = (actor: Actor) => hasRole(actor, ["admin", "store_manager"]);
export const pickupLocation = () => process.env.STORE_PICKUP_LOCATION?.trim() || churchProfile.address;
const orderFields =
  "id,code,memberId,customerName,customerEmail,customerPhone,notes,totalCents,status,createdAt,pickupInstructions,pickupCode";
const ticketFields =
  "id,orderId,eventId,eventTitle,participantName,memberId,status,confirmationCode,checkedInAt";
const itemFields =
  "id,orderId,kind,productId,eventId,name,mode,quantity,unitPriceCents,rulesSnapshot,estimatedPickupAt";

export function orderReceipt(id: string): OrderReceipt {
  const row = one<Omit<StoreOrder, "items">>(`SELECT ${orderFields} FROM store_orders WHERE id=?`, id)!;
  return {
    order: {
      ...row,
      items: all<StoreOrderItem>(`SELECT ${itemFields} FROM store_items WHERE orderId=? ORDER BY rowid`, id),
    },
    tickets: all<CommerceTicket>(
      `SELECT ${ticketFields} FROM commerce_tickets WHERE orderId=? ORDER BY rowid`,
      id,
    ),
  };
}
function ordersFor(actor: Actor, manager: boolean) {
  const orders = all<Omit<StoreOrder, "items">>(
    `SELECT ${orderFields} FROM store_orders WHERE memberId=? OR ? ORDER BY rowid DESC`,
    actor.id,
    Number(manager),
  );
  const items = all<StoreOrderItem>(
    `SELECT ${itemFields} FROM store_items WHERE orderId IN
    (SELECT id FROM store_orders WHERE memberId=? OR ?) ORDER BY rowid`,
    actor.id,
    Number(manager),
  );
  const byOrder = new Map<string, StoreOrderItem[]>();
  for (const item of items) {
    const lines = byOrder.get(item.orderId) ?? [];
    lines.push(item);
    byOrder.set(item.orderId, lines);
  }
  return orders.map((order) => ({
    ...order,
    pickupCode: order.memberId === actor.id ? order.pickupCode : "",
    items: byOrder.get(order.id) ?? [],
  }));
}
export function commerceSnapshot(actor?: Actor, view?: "member"): CommerceSnapshot {
  const store = !!actor && !view && managesStore(actor);
  const eventsManager = !!actor && !view && eventManager(actor);
  const admin = !!actor?.admin && !view;
  const churchMember = !!actor?.member.churchMember;
  const entrepreneurVerified = !!actor?.member.entrepreneurVerified;
  const enterpriseQuery = "SELECT e.*, m.name ownerName FROM enterprises e JOIN members m ON m.id=e.ownerId";
  const products = all<StoreProduct>(
    "SELECT * FROM store_products WHERE archived=0 OR ? ORDER BY name,id",
    Number(store),
  ).map((row) => ({
    ...row,
    archived: Boolean(row.archived),
    preorderEnabled: Boolean(row.preorderEnabled),
  }));
  const tickets = actor
    ? all<CommerceTicket>(
        `SELECT ${ticketFields} FROM commerce_tickets WHERE memberId=? OR eventId IN (SELECT value FROM json_each(?)) ORDER BY rowid DESC`,
        actor.id,
        JSON.stringify(!view ? managedEventIds(actor) : []),
      ).map((t) =>
        t.memberId === actor.id ? t : { ...t, confirmationCode: "", orderId: "", memberId: null },
      )
    : [];
  return {
    products,
    orders: actor ? ordersFor(actor, store) : [],
    tickets,
    events: all<CommerceEvent>(
      `SELECT e.imageUrl,e.id,e.title,e.description,e.location,e.startAt,e.endAt,e.capacity,e.admission,e.priceCents,
      e.capacity-v.occupied available FROM act_events e JOIN event_occupancy v ON v.id=e.id
      WHERE e.status='published' AND e.endAt>? AND (e.visibility='public' OR ?) ORDER BY e.startAt`,
      now(),
      Number(!!actor),
    ),
    enterprises:
      admin || churchMember
        ? all<Enterprise>(
            `${enterpriseQuery}
      WHERE ? OR (e.status='published' AND m.archived=0 AND m.churchMember=1 AND m.entrepreneurVerified=1) ORDER BY e.name`,
            Number(admin),
          ).map((e) => (admin ? e : { ...e, ownerName: "", ownerId: "" }))
        : [],
    enterpriseComments: actor && (churchMember || admin) ? all<{id:string;enterpriseId:string;authorName:string;body:string;createdAt:string;memberId:string}>(`SELECT c.id,c.enterpriseId,p.name authorName,c.body,c.createdAt,c.memberId FROM enterprise_comments c JOIN members p ON p.id=c.memberId JOIN enterprises e ON e.id=c.enterpriseId JOIN members owner ON owner.id=e.ownerId WHERE c.archived=0 AND p.archived=0 AND e.status='published' AND owner.archived=0 AND owner.churchMember=1 AND owner.entrepreneurVerified=1 ORDER BY c.createdAt DESC,c.rowid DESC`).map(({memberId,...comment})=>({...comment,canDelete:actor.admin||memberId===actor.id})) : [],
    ownEnterprises: actor
      ? all<Enterprise>(`${enterpriseQuery} WHERE e.ownerId=? ORDER BY e.name`, actor.id)
      : [],
    entrepreneurRequests: admin ? all<{memberId:string;name:string;email:string;createdAt:string}>("SELECT r.memberId,m.name,m.email,r.createdAt FROM entrepreneur_requests r JOIN members m ON m.id=r.memberId WHERE r.status='pending' AND m.archived=0 ORDER BY r.createdAt") : [],
    people: admin
      ? all<VerificationPerson>(
          "SELECT id,name,email,churchMember,entrepreneurVerified FROM members WHERE archived=0 ORDER BY name",
        ).map((p) => ({
          ...p,
          churchMember: Boolean(p.churchMember),
          entrepreneurVerified: Boolean(p.entrepreneurVerified),
        }))
      : [],
    viewer: actor
      ? {
          id: actor.id,
          admin,
          canManageEvents: eventsManager,
          canManageStore: store,
          churchMember,
          entrepreneurVerified,
          entrepreneurRequestStatus: one<{status:"pending"|"approved"|"rejected"}>("SELECT status FROM entrepreneur_requests WHERE memberId=?",actor.id)?.status,
        }
      : null,
    pickupLocation: pickupLocation(),
  };
}
