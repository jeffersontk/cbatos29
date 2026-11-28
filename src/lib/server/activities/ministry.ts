import { randomUUID } from "node:crypto";
import type {
  MinistryRecord,
  MinistryInterestRecord,
  MinistryVolunteer,
  ServingAssignmentRecord,
} from "../../activities/types";
import { one, run } from "../db";
import type { Actor } from "../records";
import { boolean, choice, field, object, requireAccess, valid } from "../validation";
import {
  activeSelf,
  eligibleMember,
  getRow,
  identifier,
  interval,
  leader,
  now,
  previous,
  type Input,
} from "./shared";

type MinistryRow = Omit<MinistryRecord, "openRoles"> & { openRoles: string };
const ministryRow = (id: string) => getRow<MinistryRow>("act_ministries", id);
function manageable(actor: Actor, id: string) {
  const m = ministryRow(id);
  requireAccess(leader(actor, m.leaderId));
  valid(!m.archived, "Ministério arquivado.");
  return m;
}
function saveMinistry(actor: Actor, input: Input) {
  const old = previous<MinistryRow>("act_ministries", input);
  if (old) {
    requireAccess(leader(actor, old.leaderId));
    valid(!old.archived || actor.admin, "Ministério arquivado.");
  }
  else requireAccess(actor.admin);
  const leaderId = identifier(input.leaderId ?? old?.leaderId);
  requireAccess(actor.admin || leaderId === old?.leaderId);
  eligibleMember(leaderId, ["admin", "ministry_leader", "ministry_subleader"]);
  const roles = input.openRoles ?? JSON.parse(old?.openRoles ?? "[]");
  valid(Array.isArray(roles) && roles.length <= 50, "Revise as funções.");
  const id = old?.id ?? randomUUID();
  run(
    `INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES(?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,leaderId=excluded.leaderId,openRoles=excluded.openRoles`,
    id,
    field(input.name ?? old?.name, "nome", true),
    field(input.description ?? old?.description ?? "", "descrição", false, 3000),
    leaderId,
    JSON.stringify([...new Set(roles.map((r) => field(r, "função", true)))]),
  );
  return id;
}
function saveVolunteer(actor: Actor, input: Input) {
  const old = previous<MinistryVolunteer>("ministry_volunteers", input);
  const ministryId = identifier(input.ministryId ?? old?.ministryId),
    memberId = identifier(input.memberId ?? old?.memberId);
  manageable(actor, ministryId);
  valid(!old || (old.ministryId === ministryId && old.memberId === memberId), "O vínculo do voluntário é fixo.");
  const interest = one<{ id: string }>(
    "SELECT id FROM ministry_interests WHERE ministryId=? AND memberId=?",
    ministryId,
    memberId,
  );
  requireAccess(actor.admin || old || interest);
  eligibleMember(memberId);
  const active = boolean(input.active ?? (old ? Boolean(old.active) : true));
  const found = one<{ id: string }>(
    "SELECT id FROM ministry_volunteers WHERE ministryId=? AND memberId=?",
    ministryId,
    memberId,
  );
  const id = found?.id ?? randomUUID();
  run(
    `INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES(?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET role=excluded.role,active=excluded.active`,
    id,
    ministryId,
    memberId,
    field(input.role ?? old?.role ?? "Voluntário", "função", true),
    Number(active),
  );
  if (!active)
    run(
      "UPDATE ministry_assignments SET status='cancelled' WHERE ministryId=? AND memberId=? AND startAt>=?",
      ministryId,
      memberId,
      now(),
    );
  if (interest)
    run("UPDATE ministry_interests SET status=? WHERE id=?", active ? "integrated" : "declined", interest.id);
  return id;
}
function saveAssignment(actor: Actor, p: Input) {
  const old = previous<ServingAssignmentRecord>("ministry_assignments", p);
  const ministryId = identifier(p.ministryId ?? old?.ministryId),
    memberId = identifier(p.memberId ?? old?.memberId);
  manageable(actor, ministryId);
  valid(
    !old || (old.ministryId === ministryId && old.status !== "cancelled" && old.endAt > now()),
    "Escala encerrada ou ministério inválido.",
  );
  valid(
    one(
      "SELECT 1 FROM ministry_volunteers v JOIN members m ON m.id=v.memberId WHERE v.memberId=? AND v.ministryId=? AND v.active=1 AND m.archived=0",
      memberId,
      ministryId,
    ),
    "Selecione um voluntário ativo deste ministério.",
  );
  const { startAt, endAt } = interval(p.startAt ?? old?.startAt, p.endAt ?? old?.endAt);
  valid(endAt > now(), "A escala já terminou.");
  const id = old?.id ?? randomUUID();
  valid(
    !one(
      "SELECT id FROM ministry_assignments WHERE memberId=? AND status<>'cancelled' AND id<>? AND startAt<? AND endAt>?",
      memberId,
      id,
      endAt,
      startAt,
    ),
    "O voluntário já está escalado nesse período.",
  );
  const role = field(p.role ?? old?.role, "função", true);
  const status =
    old && old.memberId === memberId && old.startAt === startAt && old.endAt === endAt && old.role === role
      ? old.status
      : "pending";
  run(
    `INSERT INTO ministry_assignments(id,ministryId,memberId,role,startAt,endAt,notes,status) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET memberId=excluded.memberId,role=excluded.role,startAt=excluded.startAt,endAt=excluded.endAt,
    notes=excluded.notes,status=excluded.status`,
    id,
    ministryId,
    memberId,
    role,
    startAt,
    endAt,
    field(p.notes ?? old?.notes ?? "", "observações", false, 2000),
    status,
  );
  return id;
}
export function ministryAction(actor: Actor, action: string, p: Input) {
  switch (action) {
    case "ministry.save":
      return saveMinistry(actor, object(p.ministry));
    case "ministry.archive": {
      requireAccess(actor.admin);
      const m = ministryRow(identifier(p.id)),
        archived = boolean(p.archived ?? true);
      if (!archived) eligibleMember(m.leaderId, ["admin", "ministry_leader", "ministry_subleader"]);
      run("UPDATE act_ministries SET archived=? WHERE id=?", Number(archived), m.id);
      if (archived) {
        run("UPDATE ministry_assignments SET status='cancelled' WHERE ministryId=? AND startAt>=?", m.id, now());
        run("UPDATE ministry_volunteers SET active=0 WHERE ministryId=?", m.id);
        run("UPDATE ministry_interests SET status='declined' WHERE ministryId=?", m.id);
      }
      return m.id;
    }
    case "ministry.interest": {
      activeSelf(actor);
      const m = ministryRow(identifier(p.ministryId));
      valid(!m.archived, "Ministério arquivado.");
      const current = one<MinistryInterestRecord>(
        "SELECT * FROM ministry_interests WHERE memberId=? AND ministryId=?",
        actor.id,
        m.id,
      );
      valid(!current || current.status !== "integrated", "Já existe um vínculo integrado. Converse com a liderança para alterar sua participação.");
      valid(
        !one("SELECT id FROM ministry_volunteers WHERE memberId=? AND ministryId=? AND active=1", actor.id, m.id),
        "Você já participa deste ministério.",
      );
      const id = current?.id ?? randomUUID();
      run(
        `INSERT INTO ministry_interests(id,ministryId,memberId,availability,status) VALUES(?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET availability=excluded.availability,status=excluded.status`,
        id,
        m.id,
        actor.id,
        field(p.availability, "disponibilidade", true, 1000),
        current?.status === "conversation" ? "conversation" : "new",
      );
      return id;
    }
    case "interest.review": {
      const i = getRow<MinistryInterestRecord>("ministry_interests", identifier(p.id));
      manageable(actor, i.ministryId);
      const status = choice(p.status, ["new", "conversation", "integrated", "declined"], "o status");
      valid(
        i.status !== "integrated" || status === "integrated",
        "Edite o vínculo ativo na lista de voluntários.",
      );
      if (status === "integrated" && i.status !== "integrated")
        saveVolunteer(actor, { ministryId: i.ministryId, memberId: i.memberId });
      run("UPDATE ministry_interests SET status=? WHERE id=?", status, i.id);
      return i.id;
    }
    case "volunteer.save":
      return saveVolunteer(actor, object(p.volunteer));
    case "assignment.save":
      return saveAssignment(actor, object(p.assignment));
    case "assignment.respond":
    case "assignment.cancel": {
      const slot = getRow<ServingAssignmentRecord>("ministry_assignments", identifier(p.id));
      let status = "cancelled";
      if (action === "assignment.respond") {
        requireAccess(slot.memberId === actor.id);
        valid(slot.status !== "cancelled" && slot.endAt > now(), "Escala encerrada.");
        status = choice(p.status, ["confirmed", "replacement"], "a resposta");
      } else manageable(actor, slot.ministryId);
      run("UPDATE ministry_assignments SET status=? WHERE id=?", status, slot.id);
      return slot.id;
    }
  }
}
