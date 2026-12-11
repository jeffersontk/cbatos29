import { randomUUID } from "node:crypto";
import type { EventRecord, EventRegistrationRecord } from "../../activities/types";
import { canManageEvent } from "./event-access";
import { eligibleMember } from "./shared";
import { one, run } from "../db";
import type { Actor } from "../records";
import { choice, field, object, requireAccess, valid, count } from "../validation";
import {
  activeSelf,
  code,
  eventManager,
  getRow,
  identifier,
  interval,
  now,
  previous,
  type Input,
} from "./shared";

function confirmed(id: string) {
  return one<{ occupied: number }>("SELECT occupied FROM event_occupancy WHERE id=?", id)?.occupied ?? 0;
}
function cancelEvent(id: string) {
  run("UPDATE act_events SET status='cancelled' WHERE id=?", id);
  run("UPDATE commerce_tickets SET status='cancelled' WHERE eventId=? AND status<>'cancelled'", id);
  run("UPDATE event_registrations SET status='cancelled' WHERE eventId=? AND status<>'cancelled'", id);
  return id;
}
function saveEvent(actor: Actor, p: Input) {
  requireAccess(eventManager(actor));
  const old = previous<EventRecord>("act_events", p),
    id = old?.id ?? randomUUID();
  if (old) requireAccess(canManageEvent(actor, old));
  const responsibleId = p.responsibleId === undefined ? (old?.responsibleId ?? (old ? null : actor.id)) : p.responsibleId === null || p.responsibleId === "" ? null : identifier(p.responsibleId);
  if (p.responsibleId !== undefined && responsibleId !== old?.responsibleId) {
    requireAccess(actor.admin);
    if (responsibleId) {
      const member = eligibleMember(responsibleId);
      requireAccess(eventManager({ ...actor, id: member.id, member, admin: member.roles.includes("admin") }));
    }
  }
  valid(old?.status !== "cancelled", "Evento cancelado.");
  const status = choice(p.status ?? old?.status ?? "draft", ["draft", "published", "cancelled"], "o status");
  if (status === "cancelled") {
    valid(old, "Crie o evento antes de cancelar.");
    return cancelEvent(id);
  }
  const { startAt, endAt } = interval(p.startAt ?? old?.startAt, p.endAt ?? old?.endAt);
  const capacity = count(p.capacity ?? old?.capacity, "a capacidade");
  const occupied = confirmed(id);
  const admission = choice(
    p.admission ?? old?.admission ?? "free",
    ["free", "paid_public", "paid_members"],
    "a modalidade",
  );
  const priceCents = p.priceCents ?? old?.priceCents ?? 0;
  valid(
    typeof priceCents === "number" &&
      Number.isSafeInteger(priceCents) &&
      priceCents <= 100000000 &&
      (admission === "free" ? priceCents === 0 : priceCents > 0),
    "Revise o preço da modalidade.",
  );
  if (old && (admission !== old.admission || priceCents !== old.priceCents)) {
    valid(
      !occupied && !one("SELECT 1 FROM event_registrations WHERE eventId=? AND status='waiting'", id),
      "Não é possível alterar a modalidade ou o preço com inscrições ativas.",
    );
  }
  valid(capacity >= occupied, "A capacidade deve comportar as inscrições confirmadas.");
  valid(status !== "draft" || !occupied, "Cancele as inscrições antes de voltar ao rascunho.");
  run(
    `INSERT INTO act_events(id,title,description,location,startAt,endAt,capacity,status,visibility,admission,priceCents,creatorId,responsibleId) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,location=excluded.location,
    startAt=excluded.startAt,endAt=excluded.endAt,capacity=excluded.capacity,status=excluded.status,visibility=excluded.visibility,
    admission=excluded.admission,priceCents=excluded.priceCents,responsibleId=excluded.responsibleId`,
    id,
    field(p.title ?? old?.title, "título", true),
    field(p.description ?? old?.description ?? "", "descrição", false, 3000),
    field(p.location ?? old?.location, "local", true),
    startAt,
    endAt,
    capacity,
    status,
    admission === "paid_public"
      ? "public"
      : choice(p.visibility ?? old?.visibility ?? "public", ["public", "members"], "a visibilidade"),
    admission,
    priceCents,
    old?.creatorId ?? actor.id,
    responsibleId,
  );
  if (status === "published" && endAt > now() && occupied < capacity) {
    run(
      `UPDATE event_registrations SET status='confirmed' WHERE id IN (SELECT r.id FROM event_registrations r JOIN members m
      ON m.id=r.memberId WHERE r.eventId=? AND r.status='waiting' AND m.archived=0 AND m.approved=1 ORDER BY r.rowid LIMIT ?)`,
      id,
      capacity - occupied,
    );
  }
  return id;
}
export function eventAction(actor: Actor, action: string, p: Input) {
  switch (action) {
    case "event.save":
      return saveEvent(actor, object(p.event));
    case "event.cancel":
      requireAccess(eventManager(actor));
      { const event = getRow<EventRecord>("act_events", identifier(p.id)); requireAccess(canManageEvent(actor, event)); return cancelEvent(event.id); }
    case "event.register": {
      activeSelf(actor);
      const event = getRow<EventRecord>("act_events", identifier(p.eventId));
      valid(event.status === "published" && event.endAt > now(), "Inscrições encerradas.");
      valid(event.admission === "free", "Reserve sua participação na loja.");
      valid(
        !one(
          "SELECT 1 FROM commerce_tickets WHERE eventId=? AND (memberId=? OR email=?) AND status<>'cancelled'",
          event.id,
          actor.id,
          actor.member.email,
        ),
        "Você já tem uma inscrição neste evento.",
      );
      valid(
        !one(
          "SELECT 1 FROM event_registrations WHERE eventId=? AND memberId=? AND status<>'cancelled'",
          event.id,
          actor.id,
        ),
        "Você já tem uma inscrição neste evento.",
      );
      const id = randomUUID();
      run(
        "INSERT INTO event_registrations(id,eventId,memberId,status,confirmationCode,createdAt) VALUES(?,?,?,?,?,?)",
        id,
        event.id,
        actor.id,
        confirmed(event.id) < event.capacity ? "confirmed" : "waiting",
        code(),
        now(),
      );
      return id;
    }
    case "registration.cancel": {
      const r = getRow<EventRegistrationRecord>("event_registrations", identifier(p.id));
      requireAccess(r.memberId === actor.id || canManageEvent(actor, getRow<EventRecord>("act_events", r.eventId)));
      valid(
        !r.checkedInAt &&
          r.status !== "cancelled" &&
          getRow<EventRecord>("act_events", r.eventId).endAt > now(),
        "Inscrição encerrada.",
      );
      run("UPDATE event_registrations SET status='cancelled' WHERE id=?", r.id);
      return r.id;
    }
    case "event.checkin": {
      requireAccess(eventManager(actor));
      const e = getRow<EventRecord>("act_events", identifier(p.eventId));
      requireAccess(canManageEvent(actor, e));
      valid(
        e.status === "published" &&
          Date.now() >= Date.parse(e.startAt) - 3600000 &&
          Date.now() <= Date.parse(e.endAt),
        "Check-in fechado.",
      );
      const r = one<EventRegistrationRecord>(
        `SELECT r.* FROM event_registrations r JOIN members m ON m.id=r.memberId WHERE r.eventId=? AND
        r.confirmationCode=? AND r.status='confirmed' AND m.archived=0`,
        e.id,
        field(p.code, "código", true, 40).toUpperCase(),
      );
      valid(r && !r.checkedInAt, "Código inválido ou já utilizado.");
      run("UPDATE event_registrations SET checkedInAt=? WHERE id=?", now(), r.id);
      return r.id;
    }
  }
}
