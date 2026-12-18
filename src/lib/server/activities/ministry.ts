import { randomUUID } from "node:crypto";
import { ministryServices } from "../../activities/services";
import type {
  MinistryRecord,
  MinistryInterestRecord,
  MinistryVolunteer,
  ServingAssignmentRecord,
} from "../../activities/types";
import { activeVolunteer, generalMinistryManager, ministryPeopleManager, ministryScheduleManager, groupScheduleManager } from "./ministry-access";
import { all, one, run } from "../db";
import type { Actor } from "../records";
import { boolean, choice, field, object, requireAccess, valid } from "../validation";
import {
  activeSelf,
  day,
  eligibleMember,
  getRow,
  identifier,
  interval,
  now,
  previous,
  type Input,
} from "./shared";

type MinistryRow = Omit<MinistryRecord, "openRoles"> & { openRoles: string };
const ministryRow = (id: string) => getRow<MinistryRow>("act_ministries", id);
function manageable(actor: Actor, id: string) {
  const m = ministryRow(id);
  requireAccess(ministryPeopleManager(actor, m));
  valid(!m.archived, "Ministério arquivado.");
  return m;
}
function roleCatalog(value: unknown) {
  valid(Array.isArray(value) && value.length <= 50, "Revise as funções.");
  const roles = value.map((role) => field(role, "função", true, 80));
  valid(new Set(roles).size === roles.length, "As funções não podem se repetir.");
  return roles;
}
function saveMinistry(actor: Actor, input: Input) {
  const old = previous<MinistryRow>("act_ministries", input);
  if (old) {
    requireAccess(ministryPeopleManager(actor, old) || (old.archived && generalMinistryManager(actor)));
    valid(!old.archived || generalMinistryManager(actor), "Ministério arquivado.");
  }
  else requireAccess(generalMinistryManager(actor));
  const leaderId = identifier(input.leaderId ?? old?.leaderId);
  requireAccess(generalMinistryManager(actor) || leaderId === old?.leaderId);
  eligibleMember(leaderId, ["admin", "ministry_leader"]);
  const subLeaderId = input.subLeaderId === null || input.subLeaderId === "" ? null : input.subLeaderId === undefined ? old?.subLeaderId ?? null : identifier(input.subLeaderId);
  if(subLeaderId) { const candidate=eligibleMember(subLeaderId); valid(activeVolunteer(subLeaderId,old?.id ?? "") || candidate.roles.some(r=>r==="admin"||r==="ministry_subleader"),"Selecione um voluntário ativo ou sublíder."); }
  const extraInput=input.additionalLeaderIds??(old?all<{memberId:string}>("SELECT memberId FROM ministry_additional_leaders WHERE ministryId=?",old.id).map(r=>r.memberId):[]);
  valid(Array.isArray(extraInput)&&extraInput.length<=20,"Selecione até 20 lideranças adicionais.");
  const extraIds=[...new Set(extraInput.map(identifier))].filter(id=>id!==leaderId);
  if(input.additionalLeaderIds!==undefined)requireAccess(generalMinistryManager(actor));
  for(const id of extraIds)eligibleMember(id,["admin","ministry_leader"]);
  const roles = input.openRoles ?? JSON.parse(old?.openRoles ?? "[]");
  const normalizedRoles = roleCatalog(roles);
  const id = old?.id ?? randomUUID();
  run(
    `INSERT INTO act_ministries(id,name,description,leaderId,openRoles,subLeaderId) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,leaderId=excluded.leaderId,openRoles=excluded.openRoles,subLeaderId=excluded.subLeaderId`,
    id,
    field(input.name ?? old?.name, "nome", true),
    field(input.description ?? old?.description ?? "", "descrição", false, 3000),
    leaderId,
    JSON.stringify(normalizedRoles),
    subLeaderId,
  );
  run("DELETE FROM ministry_additional_leaders WHERE ministryId=?",id);
  for(const memberId of extraIds)run("INSERT INTO ministry_additional_leaders VALUES(?,?)",id,memberId);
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
  requireAccess(ministryPeopleManager(actor, ministryRow(ministryId)));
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
function fixedServiceStart(startAt: string) {
  const local = new Date(Date.parse(startAt) - 3 * 60 * 60000).toISOString();
  return local.slice(17) === "00.000Z" && ministryServices.some((service) => service.start === local.slice(11, 16));
}
function saveAssignment(actor: Actor, p: Input, serviceMode = false) {
  const old = previous<ServingAssignmentRecord>("ministry_assignments", p);
  const ministryId = identifier(p.ministryId ?? old?.ministryId),
    memberId = identifier(p.memberId ?? old?.memberId);
  const ministry = ministryRow(ministryId);
  const groupId = p.groupId === null || p.groupId === "" ? null : p.groupId === undefined ? old?.groupId ?? null : identifier(p.groupId);
  requireAccess(ministryScheduleManager(actor,ministry) || (!!groupId && groupScheduleManager(actor,groupId)));
  if(old) requireAccess(ministryScheduleManager(actor,ministryRow(old.ministryId)) || (!!old.groupId && groupScheduleManager(actor,old.groupId)));
  valid(!ministry.archived,"Ministério arquivado.");
  if(groupId) {
    const group = getRow<{ministryId:string;archived:number}>("ministry_groups",groupId);
    valid(group.ministryId===ministryId && !group.archived,"Subgrupo inválido.");
    valid(one("SELECT 1 FROM ministry_group_members WHERE groupId=? AND memberId=?",groupId,memberId) || one("SELECT 1 FROM ministry_groups WHERE id=? AND leaderId=?",groupId,memberId),"Selecione um integrante deste subgrupo.");
  }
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
  const role = field(p.role ?? old?.role, "função", true);
  const roles: string[] = JSON.parse(ministry.openRoles);
  valid(!roles.length || roles.includes(role) || old?.role === role, "Selecione uma função cadastrada neste ministério.");
  valid(
    !(serviceMode || (old && fixedServiceStart(old.startAt) && fixedServiceStart(startAt)) ? one(
      "SELECT id FROM ministry_assignments WHERE memberId=? AND status<>'cancelled' AND id<>? AND startAt=? AND (ministryId<>? OR (COALESCE(groupId,'')=? AND role=?))",
      memberId, id, startAt, ministryId, groupId ?? "", role,
    ) : one(
      "SELECT id FROM ministry_assignments WHERE memberId=? AND status<>'cancelled' AND id<>? AND startAt<? AND endAt>?",
      memberId,
      id,
      endAt,
      startAt,
    )),
    "O voluntário já está escalado nesse período.",
  );
  const status =
    old && (old.groupId ?? null) === groupId && old.memberId === memberId && old.startAt === startAt && old.endAt === endAt && old.role === role
      ? old.status
      : "pending";
  run(
    `INSERT INTO ministry_assignments(id,ministryId,memberId,role,startAt,endAt,notes,status,groupId) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET memberId=excluded.memberId,role=excluded.role,startAt=excluded.startAt,endAt=excluded.endAt,
    notes=excluded.notes,status=excluded.status,groupId=excluded.groupId`,
    id,
    ministryId,
    memberId,
    role,
    startAt,
    endAt,
    field(p.notes ?? old?.notes ?? "", "observações", false, 2000),
    status,
    groupId,
  );
  return id;
}
export function ministryAction(actor: Actor, action: string, p: Input) {
  switch (action) {
    case "ministry.roles.save": {
      const ministry = manageable(actor, identifier(p.id));
      const roles = roleCatalog(p.roles);
      run("UPDATE act_ministries SET openRoles=? WHERE id=?", JSON.stringify(roles), ministry.id);
      return ministry.id;
    }
    case "ministry.role.create": {
      const ministry=manageable(actor,identifier(p.id));
      const name=field(p.name,"nome da função",true,80);
      const roles:string[]=JSON.parse(ministry.openRoles);
      valid(!roles.some(role=>role.toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR")),"Esta função já está cadastrada.");
      const updated=roleCatalog([...roles,name]);
      run("UPDATE act_ministries SET openRoles=? WHERE id=?",JSON.stringify(updated),ministry.id);
      return ministry.id;
    }
    case "assignment.schedule": {
      const input = object(p.assignment);
      valid(input.id === undefined, "Crie uma nova escala para selecionar encontros.");
      const ministry = ministryRow(identifier(input.ministryId));
      const roles: string[] = JSON.parse(ministry.openRoles);
      const role = field(input.role, "função", true, 80);
      valid(roles.includes(role), "Selecione uma função cadastrada neste ministério.");
      const date = day(input.date);
      const services = input.services;
      valid(Array.isArray(services) && services.length > 0 && services.length <= 4 && new Set(services).size === services.length, "Selecione encontros válidos sem repetir.");
      const selected = services.map((key) => {
        const service = ministryServices.find((entry) => entry.key === key);
        valid(service, "Selecione encontros válidos.");
        return service;
      });
      const duration = input.durationMinutes ?? 90;
      valid(typeof duration === "number" && Number.isInteger(duration) && duration >= 15 && duration <= 240, "A duração deve estar entre 15 e 240 minutos.");
      let firstId = "";
      for (const service of selected) {
        const startAt = new Date(`${date}T${service.start}:00-03:00`).toISOString();
        valid(startAt > now(), "O encontro deve estar no futuro.");
        const endAt = new Date(Date.parse(startAt) + duration * 60000).toISOString();
        const id = saveAssignment(actor, { ...input, role, startAt, endAt }, true);
        firstId ||= id;
      }
      return firstId;
    }
    case "ministry.group.save": {
      const input=object(p.group), old=previous<{id:string;ministryId:string;name:string;leaderId:string;archived:number}>("ministry_groups",input);
      const ministryId=identifier(input.ministryId ?? old?.ministryId), m=manageable(actor,ministryId);
      valid(!old || old.ministryId===ministryId,"O ministério do subgrupo é fixo.");
      const leaderId=identifier(input.leaderId ?? old?.leaderId); eligibleMember(leaderId);
      valid(activeVolunteer(leaderId,ministryId) || (leaderId===m.leaderId && eligibleMember(leaderId,["admin","ministry_leader"])),"O líder deve ser voluntário ativo do ministério.");
      const id=old?.id ?? randomUUID(), archived=boolean(input.archived ?? Boolean(old?.archived));
      run("INSERT INTO ministry_groups(id,ministryId,name,leaderId,archived) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,leaderId=excluded.leaderId,archived=excluded.archived",id,ministryId,field(input.name ?? old?.name,"nome",true),leaderId,Number(archived));
      if(archived) run("UPDATE ministry_assignments SET status='cancelled' WHERE groupId=? AND startAt>=?",id,now());
      return id;
    }
    case "ministry.group.member": {
      const groupId=identifier(p.groupId), g=getRow<{ministryId:string;archived:number}>("ministry_groups",groupId);
      manageable(actor,g.ministryId); valid(!g.archived,"Subgrupo arquivado.");
      const memberId=identifier(p.memberId), active=boolean(p.active);
      if(active) { valid(activeVolunteer(memberId,g.ministryId),"Selecione um voluntário ativo deste ministério."); run("INSERT OR IGNORE INTO ministry_group_members(groupId,memberId) VALUES(?,?)",groupId,memberId); }
      else { run("DELETE FROM ministry_group_members WHERE groupId=? AND memberId=?",groupId,memberId); run("UPDATE ministry_assignments SET status='cancelled' WHERE groupId=? AND memberId=? AND startAt>=?",groupId,memberId,now()); }
      return groupId;
    }
    case "ministry.save":
      return saveMinistry(actor, object(p.ministry));
    case "ministry.archive": {
      requireAccess(generalMinistryManager(actor));
      const m = ministryRow(identifier(p.id)),
        archived = boolean(p.archived ?? true);
      if (!archived) eligibleMember(m.leaderId, ["admin", "ministry_leader"]);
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
        field(p.availability ?? current?.availability ?? "", "disponibilidade", false, 1000),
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
      } else requireAccess(ministryScheduleManager(actor,ministryRow(slot.ministryId)) || (!!slot.groupId && groupScheduleManager(actor,slot.groupId)));
      run("UPDATE ministry_assignments SET status=? WHERE id=?", status, slot.id);
      return slot.id;
    }
  }
}
