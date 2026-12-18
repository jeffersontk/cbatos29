import type { AppSession, AppUserRole } from "../auth/session";
import type { CellNetwork, CommunityCell, CommunityMember, CommunitySnapshot, CommunityFamily, ExpansionRequest } from "../community/types";
import { all, one } from "./db";
import { requireAccess, valid } from "./validation";

type MemberRecord = Omit<CommunityMember, "approved" | "archived" | "roles" | "ministries"> & {
  approved: number; archived: number; roles: string; ministries: string;
};
const memberQuery = `SELECT m.id,m.name,m.email,m.phone,m.neighborhood,m.status,m.journeyStep,m.joinedAt,coalesce((SELECT group_concat(c.name, ', ') FROM ebd_enrollments en JOIN ebd_classes c ON c.id=en.classId WHERE en.memberId=m.id AND en.status='active' AND c.archived=0),'') ebdClass,
  m.birthday,m.roles,(SELECT json_group_array(mi.name) FROM ministry_volunteers v JOIN act_ministries mi ON mi.id=v.ministryId WHERE v.memberId=m.id AND v.active=1 AND mi.archived=0) ministries,m.approved,m.archived,m.cellId,m.churchMember,m.entrepreneurVerified,coalesce(c.name,'') cell
  FROM members m LEFT JOIN cells c ON c.id=m.cellId`;
function memberFrom(row: MemberRecord): CommunityMember {
  return { ...row, approved: Boolean(row.approved), archived: Boolean(row.archived), churchMember: Boolean(row.churchMember), entrepreneurVerified: Boolean(row.entrepreneurVerified), roles: JSON.parse(row.roles), ministries: JSON.parse(row.ministries) };
}
export function findMember(id: string) {
  const row = one<MemberRecord>(memberQuery + " WHERE m.id=?", id);
  valid(row, "Cadastro não encontrado.");
  return memberFrom(row);
}

export function actorFor(session: AppSession) {
  requireAccess(session?.memberId);
  const member = findMember(session.memberId);
  requireAccess(!member.archived);
  const roles: AppUserRole[] = member.approved ? member.roles : ["member_common"];
  const admin = roles.includes("admin");
  const generalCellLeader = roles.includes("cells_general_leader");
  const networkCoordinator = roles.includes("network_coordinator");
  const memberManager = admin || generalCellLeader;
  const cellLeader = roles.includes("cell_leader") || generalCellLeader || networkCoordinator;
  return { id: member.id, member, admin, memberManager, cellLeader, generalCellLeader, networkCoordinator };
}
export type Actor = ReturnType<typeof actorFor>;

export function managesCell(actor: Actor, id: string | null) {
  return actor.admin || actor.generalCellLeader || Boolean(id && managedCellIds(actor).includes(id));
}
export function managesNetwork(actor:Actor,id:string|null) {
  return actor.admin || actor.generalCellLeader || Boolean(id && actor.networkCoordinator && one("SELECT 1 FROM cell_network_coordinators WHERE networkId=? AND memberId=?",id,actor.id));
}
export function managedCellIds(actor:Actor):string[] {
  return all<{id:string}>(`SELECT c.id FROM cells c WHERE ? OR
    (? AND (c.leaderId=? OR c.coLeaderId=? OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=c.id AND al.memberId=?))) OR
    (? AND EXISTS(SELECT 1 FROM cell_network_coordinators n WHERE n.networkId=c.networkId AND n.memberId=?))`,
    Number(actor.admin||actor.generalCellLeader),Number(actor.member.roles.includes("cell_leader")&&actor.member.approved),actor.id,actor.id,actor.id,Number(actor.networkCoordinator),actor.id).map(c=>c.id);
}
export function canManageMember(actor: Actor, member: CommunityMember) {
  if (actor.admin) return true;
  if (member.roles.some(role => role !== "member_common")) return false;
  return actor.memberManager || managesCell(actor, member.cellId);
}

const cellQuery = `SELECT c.id,c.name,c.neighborhood,c.postalCode,c.leaderId,c.coLeaderId,c.networkId,coalesce(n.name,'') networkName,
  coalesce((SELECT group_concat(lm.name, ' e ') FROM members lm WHERE lm.id=c.leaderId OR lm.id=c.coLeaderId OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=c.id AND al.memberId=lm.id)), '') leaders,
  (SELECT json_group_array(memberId) FROM cell_additional_leaders WHERE cellId=c.id) additionalLeaderIds,c.schedule,c.focus,c.capacity,c.archived,
  (SELECT count(*) FROM members m WHERE m.archived=0 AND m.cellId=c.id) members,
  (SELECT count(*) FROM family f JOIN members m ON m.id=f.memberId WHERE m.archived=0 AND m.cellId=c.id AND f.linkedToCell=1) familyCount
  FROM cells c LEFT JOIN members l ON l.id=c.leaderId LEFT JOIN members p ON p.id=c.coLeaderId LEFT JOIN cell_networks n ON n.id=c.networkId`;
function cells(where: string, ...params: string[]) {
  return all<Omit<CommunityCell, "vacancies" | "archived"> & { archived: number }>(cellQuery + " WHERE " + where + " ORDER BY c.name COLLATE NOCASE", ...params).map(row => ({
    ...row, additionalLeaderIds: JSON.parse(String(row.additionalLeaderIds)), archived: Boolean(row.archived), vacancies: row.capacity - row.members - row.familyCount,
  }));
}
export function findCell(id: string) {
  const cell = cells("c.id=?", id)[0];
  valid(cell, "Célula não encontrada.");
  return cell;
}
export function getPublicCells() {
  return cells("c.archived=0").map(cell=>({...cell,postalCode:undefined}));
}
export function snapshot(actor: Actor, view?: "member"): CommunitySnapshot {
  const { id } = actor;
  const actorManaged = managedCellIds(actor);
  const canManageOwnCells = actor.member.approved && (actor.admin || actor.generalCellLeader || Boolean(one(
    "SELECT 1 FROM cells WHERE archived=0 AND id IN (SELECT value FROM json_each(?)) LIMIT 1", JSON.stringify(actorManaged),
  )));
  const cellParticipants = actor.member.approved && actor.member.cellId
    ? all<{id:string;name:string;cellId:string;isLeader:number}>(`SELECT m.id,m.name,m.cellId,
        CASE WHEN m.id=c.leaderId OR m.id=c.coLeaderId OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=c.id AND al.memberId=m.id) THEN 1 ELSE 0 END isLeader
        FROM members m JOIN cells c ON c.id=m.cellId
        WHERE c.id=? AND c.archived=0 AND m.archived=0 ORDER BY m.name COLLATE NOCASE`, actor.member.cellId)
      .map(row => ({...row,isLeader:Boolean(row.isLeader)}))
    : [];
  const admin = !view && actor.admin;
  const memberManager = !view && actor.memberManager;
  const cellLeader = !view && actor.cellLeader;
  const managed = view ? [] : actorManaged;
  const scope = JSON.stringify(managed);
  const scoped = !memberManager;
  const memberCondition = memberManager ? "1" : cellLeader
    ? "(m.id=? OR m.cellId IN (SELECT value FROM json_each(?)) OR m.id IN (SELECT leaderId FROM cells WHERE id IN (SELECT value FROM json_each(?))) OR m.id IN (SELECT coLeaderId FROM cells WHERE id IN (SELECT value FROM json_each(?))) OR m.id IN (SELECT memberId FROM cell_additional_leaders WHERE cellId IN (SELECT value FROM json_each(?))))" : "m.id=?";
  const memberParams = scoped ? (cellLeader ? [id, scope,scope,scope,scope] : [id]) : [];
  const members = all<MemberRecord>(memberQuery + " WHERE " + memberCondition + " ORDER BY m.name COLLATE NOCASE", ...memberParams).map(memberFrom);
  const cellScope = !admin && cellLeader;
  const available = cells(admin ? "1" : cellScope ? "c.id IN (SELECT value FROM json_each(?))" : "c.archived=0", ...(cellScope ? [scope] : []));
  const family = all<Omit<CommunityFamily, "linkedToCell"> & { linkedToCell: number }>(
    "SELECT f.* FROM family f JOIN members m ON m.id=f.memberId WHERE " + memberCondition + " ORDER BY f.name", ...memberParams,
  ).map(row => ({ ...row, linkedToCell: Boolean(row.linkedToCell) }));
  const requestCondition = admin || (!view&&actor.generalCellLeader) ? "1" : cellLeader ? "c.id IN (SELECT value FROM json_each(?))" : "r.memberId=?";
  const requestParams = admin || (!view&&actor.generalCellLeader) ? [] : [cellLeader?scope:id];
  const networks:CellNetwork[] = view ? [] : all<{id:string;name:string;color:CellNetwork["color"]}>(`SELECT n.* FROM cell_networks n WHERE ? OR
    (? AND EXISTS(SELECT 1 FROM cell_network_coordinators c WHERE c.networkId=n.id AND c.memberId=?)) OR
    n.id IN (SELECT networkId FROM cells WHERE id IN (SELECT value FROM json_each(?))) ORDER BY n.name`,
    Number(actor.admin||actor.generalCellLeader),Number(actor.networkCoordinator),id,scope).map(n=>{
      const coordinators=all<{id:string;name:string}>("SELECT m.id,m.name FROM cell_network_coordinators c JOIN members m ON m.id=c.memberId WHERE c.networkId=? ORDER BY m.name",n.id);
      return {...n,coordinatorIds:coordinators.map(c=>c.id),coordinatorNames:coordinators.map(c=>c.name)};
    });
  return {
    cellParticipants, canManageOwnCells,
    networks,
    cellLeaderCandidates:!view&&(actor.admin||actor.generalCellLeader||actor.networkCoordinator)?all<{id:string;name:string}>(`SELECT m.id,m.name FROM members m WHERE m.archived=0 AND m.approved=1
      AND EXISTS(SELECT 1 FROM json_each(m.roles) WHERE value IN ('cell_leader','admin'))
      AND (? OR m.cellId IS NULL OR m.cellId IN (SELECT value FROM json_each(?))) ORDER BY m.name`,Number(actor.admin||actor.generalCellLeader),scope):[],
    cellLeadership:{managedCellIds:managed,canCreateCells:!view&&(actor.admin||actor.generalCellLeader||(actor.networkCoordinator&&networks.some(n=>n.coordinatorIds.includes(id)))),canAssignLeaders:!view&&(actor.admin||actor.generalCellLeader||actor.networkCoordinator),canManageNetworks:!view&&(actor.admin||actor.generalCellLeader)},
    members, cells: available.map(cell=>({...cell,postalCode:admin||cellLeader||cell.id===actor.member.cellId?cell.postalCode:undefined})), family,
    familyLinks: all(`SELECT f.id,f.memberId,m.name memberName,f.relativeId,r.name relativeName,f.relationship,f.status,f.createdAt,f.respondedAt
      FROM family_links f JOIN members m ON m.id=f.memberId JOIN members r ON r.id=f.relativeId
      WHERE m.archived=0 AND r.archived=0 AND (f.memberId IN (SELECT value FROM json_each(?)) OR f.relativeId IN (SELECT value FROM json_each(?))) ORDER BY f.createdAt DESC`, JSON.stringify(members.filter(m=>!m.archived).map(m=>m.id)),JSON.stringify(members.filter(m=>!m.archived).map(m=>m.id))),
    requests: all(`SELECT r.id,r.memberId,m.name memberName,r.cellId,c.name cellName,r.status,r.createdAt
      FROM cell_requests r JOIN members m ON m.id=r.memberId JOIN cells c ON c.id=r.cellId
      WHERE ${requestCondition} ORDER BY r.rowid DESC`, ...requestParams),
    expansionRequests: admin || cellLeader ? all<ExpansionRequest>(
      "SELECT id,neighborhood,interestedPeople,potentialLeader,status FROM expansion WHERE " + (admin ? "1" : "createdBy=?") + " ORDER BY rowid DESC",
      ...(admin ? [] : [id]),
    ) : [],
    profileChanges: all(`SELECT p.id,p.memberId,m.name memberName,p.email,p.status FROM profile_changes p
      JOIN members m ON m.id=p.memberId WHERE ${admin ? "1" : "p.memberId=?"} ORDER BY p.rowid DESC`, ...(admin ? [] : [id])),
    audit: admin || memberManager || cellLeader ? all(`SELECT a.id,m.name actor,a.action,a.target,a.createdAt FROM audit a
      JOIN members m ON m.id=a.actorId WHERE ${admin ? "1" : "a.actorId=?"} ORDER BY a.rowid DESC LIMIT 250`, ...(admin ? [] : [id])) : [],
  };
}
