import { randomUUID } from "node:crypto";
import type { AppUserRole } from "../auth/session";
import type { CommunityMember, CommunityFamily } from "../community/types";
import { revokeCredentials } from "./auth";
import { one, run } from "./db";
import { canManageMember, findMember, findCell, type Actor } from "./records";
import { assignCell } from "./cells";
import { boolean, choice, CommunityError, emailAddress, field, object, phoneNumber, requireAccess, valid } from "./validation";

const validRoles: AppUserRole[] = ["admin", "ministries_general_leader", "ministry_leader", "ministry_subleader", "cell_leader", "cells_general_leader", "network_coordinator", "ebd_teacher", "store_manager", "member_common"];
type Input = Record<string, unknown>;
export type ImportReport = { importedCount: number; skippedCount: number; issues: { line: number; message: string }[] };

function uniqueEmail(email: string, id: string) {
  valid(!one("SELECT id FROM members WHERE email=? AND id<>?", email, id), "Este e-mail já está cadastrado.");
}
function updateEmail(id: string, email: string) {
  uniqueEmail(email, id);
  run("UPDATE members SET email=? WHERE id=?", email, id);
  revokeCredentials(id);
  run("UPDATE profile_changes SET status='rejected' WHERE memberId=? AND status='pending'", id);
}
function protectLastAdmin(id: string) {
  valid(one(`SELECT m.id FROM members m, json_each(m.roles) r WHERE r.value='admin'
    AND m.id<>? AND m.archived=0 AND m.approved=1`, id), "Mantenha pelo menos um administrador ativo.");
}
function protectActivityLeadership(id: string, roles: AppUserRole[] = []) {
  if (!roles.includes("admin") && !roles.includes("ebd_teacher")) {
    valid(!one("SELECT id FROM ebd_classes WHERE (teacherId=? OR EXISTS(SELECT 1 FROM ebd_class_teachers et WHERE et.classId=ebd_classes.id AND et.memberId=?)) AND archived=0", id,id), "Altere o professor das turmas ativas antes de remover o papel ou arquivar o cadastro.");
  }
  if (!roles.some(role => ["admin", "ministries_general_leader", "ministry_leader", "ministry_subleader"].includes(role))) {
    valid(!one("SELECT id FROM act_ministries WHERE (leaderId=? OR EXISTS(SELECT 1 FROM ministry_additional_leaders al WHERE al.ministryId=act_ministries.id AND al.memberId=?)) AND archived=0", id,id), "Altere a liderança dos ministérios ativos antes de remover o papel ou arquivar o cadastro.");
  }
}
function roleList(actor: Actor, input: unknown, current?: CommunityMember) {
  if (input === undefined) return current?.roles || ["member_common"];
  valid(Array.isArray(input) && input.length > 0 && input.length <= validRoles.length, "Informe os papéis da conta.");
  const roles = [...new Set(input.map(value => choice(value, validRoles, "os papéis da conta")))];
  if (!actor.admin) {
    const original = current?.roles || ["member_common"];
    requireAccess(roles.length === original.length && roles.every(role => original.includes(role)));
  }
  if (current?.roles.includes("admin") && !roles.includes("admin")) protectLastAdmin(current.id);
  if (current && !roles.includes("cell_leader") && !roles.includes("admin")) {
    valid(!one("SELECT id FROM cells WHERE (leaderId=? OR coLeaderId=? OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=cells.id AND al.memberId=?)) AND archived=0", current.id,current.id,current.id), "Altere a liderança da célula antes de remover este papel.");
  }
  if(current&&!roles.includes("network_coordinator")&&!roles.includes("admin"))valid(!one("SELECT 1 FROM cell_network_coordinators WHERE memberId=?",current.id),"Reatribua a coordenação de rede antes de remover este papel.");
  if (current) protectActivityLeadership(current.id, roles);
  return roles;
}
export function saveMember(actor: Actor, input: Input) {
  const current = input.id === undefined ? undefined : findMember(field(input.id, "membro", true));
  requireAccess(current ? canManageMember(actor, current) : actor.memberManager);
  valid(!current?.archived, "Restaure o cadastro antes de editá-lo.");
  const id = current?.id || randomUUID();
  const email = emailAddress(input.email ?? current?.email);
  const name = field(input.name ?? current?.name, "nome", true);
  const roles = roleList(actor, input.roles, current);
  const status = choice(input.status ?? current?.status ?? "Em integracao", ["Ativo", "Em integracao", "Em cuidado"] as const, "o status");
  const ministries = input.ministries ?? current?.ministries ?? [];
  valid(Array.isArray(ministries) && ministries.length <= 30, "Revise os ministérios.");
  const values = [
    name, phoneNumber(input.phone ?? current?.phone ?? "", false), field(input.neighborhood ?? current?.neighborhood ?? "", "bairro"),
    status, field(input.journeyStep ?? current?.journeyStep ?? "", "jornada", false, 2000),
    field(input.joinedAt ?? current?.joinedAt ?? new Date().toISOString().slice(0,10), "data de entrada"),
    field(input.ebdClass ?? current?.ebdClass ?? "", "turma"), JSON.stringify(ministries.map(m => field(m, "ministério", true))),
    field(input.birthday ?? current?.birthday ?? "", "nascimento"), JSON.stringify(roles),
  ];
  if (!current) {
    uniqueEmail(email, id);
    run("INSERT INTO members(id,email,approved,name,phone,neighborhood,status,journeyStep,joinedAt,ebdClass,ministries,birthday,roles) VALUES(?,?,1,?,?,?,?,?,?,?,?,?,?)", id, email, ...values);
  } else {
    if (email !== current.email) {
      requireAccess(actor.admin);
      updateEmail(id, email);
    }
    run("UPDATE members SET name=?,phone=?,neighborhood=?,status=?,journeyStep=?,joinedAt=?,ebdClass=?,ministries=?,birthday=?,roles=? WHERE id=?", ...values, id);
  }
  if (input.cellId !== undefined && input.cellId !== (current?.cellId ?? null)) assignCell(actor, id, input.cellId);
  return id;
}

export function archiveMember(actor: Actor, id: string, archived: boolean) {
  const member = findMember(id);
  requireAccess(canManageMember(actor, member));
  valid(!archived || actor.id !== id, "Não é possível arquivar sua própria conta.");
  if (archived) {
    protectActivityLeadership(id);
    if (member.roles.includes("admin")) protectLastAdmin(id);
    valid(!one("SELECT id FROM cells WHERE (leaderId=? OR coLeaderId=? OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=cells.id AND al.memberId=?)) AND archived=0", id,id,id), "Altere a liderança da célula antes de arquivar o cadastro.");
    valid(!one("SELECT 1 FROM cell_network_coordinators WHERE memberId=?",id),"Reatribua a coordenação de rede antes de arquivar o cadastro.");
    run("UPDATE family SET linkedToCell=0 WHERE memberId=?", id);
    run("UPDATE members SET cellId=NULL WHERE id=?", id);
    run("UPDATE cell_requests SET status='rejected' WHERE memberId=? AND status='pending'", id);
    run("UPDATE profile_changes SET status='rejected' WHERE memberId=? AND status='pending'", id);
    revokeCredentials(id);
  }
  run("UPDATE members SET archived=? WHERE id=?", Number(archived), id);
  return id;
}
export function importMembers(actor: Actor, input: unknown): ImportReport {
  requireAccess(actor.memberManager);
  valid(Array.isArray(input) && input.length > 0 && input.length <= 2000, "Envie entre 1 e 2.000 linhas.");
  const report: ImportReport = { importedCount: 0, skippedCount: 0, issues: [] };
  input.forEach((value, index) => {
    let line = index + 2;
    run("SAVEPOINT import_row");
    try {
      const row = object(value);
      if (Number.isSafeInteger(row.line) && Number(row.line) >= 2) line = Number(row.line);
      valid(row.id === undefined, "A importação cria novos membros.");
      if (row.cell) {
        const cell = one<{ id: string }>("SELECT id FROM cells WHERE name=? AND archived=0", field(row.cell, "célula", true));
        valid(cell, "Célula não encontrada.");
        saveMember(actor, { ...row, cellId: cell.id });
      } else {
        saveMember(actor, row);
      }
      report.importedCount++;
    } catch (error) {
      run("ROLLBACK TO import_row");
      if (!(error instanceof CommunityError)) throw error;
      report.issues.push({ line, message: error.message });
      report.skippedCount++;
    } finally {
      run("RELEASE import_row");
    }
  });
  return report;
}
export function saveProfile(actor: Actor, profile: Input) {
  const current = actor.member;
  const name = field(profile.name ?? current.name, "nome", true);
  const phone = phoneNumber(profile.phone ?? current.phone, false);
  const neighborhood = field(profile.neighborhood ?? current.neighborhood, "bairro");
  const birthday = field(profile.birthday ?? current.birthday, "nascimento");
  run("UPDATE members SET name=?,phone=?,neighborhood=?,birthday=? WHERE id=?", name, phone, neighborhood, birthday, actor.id);
  if (profile.email !== undefined) {
    const email = emailAddress(profile.email);
    if (email !== current.email) {
      uniqueEmail(email, actor.id);
      const previous = one<{ email: string }>("SELECT email FROM profile_changes WHERE memberId=? AND status='pending'", actor.id);
      if (previous?.email !== email) {
        run("UPDATE profile_changes SET status='rejected' WHERE memberId=? AND status='pending'", actor.id);
        run("INSERT INTO profile_changes(id,memberId,email,createdAt) VALUES(?,?,?,?)", randomUUID(), actor.id, email, new Date().toISOString());
      }
    }
  }
  return actor.id;
}
export function reviewProfile(actor: Actor, id: string, approved: boolean) {
  requireAccess(actor.admin);
  const change = one<{ memberId: string; email: string }>("SELECT memberId,email FROM profile_changes WHERE id=? AND status='pending'", id);
  valid(change, "Alteração de e-mail pendente não encontrada.");
  if (approved) updateEmail(change.memberId, change.email);
  run("UPDATE profile_changes SET status=? WHERE id=?", approved ? "approved" : "rejected", id);
  return id;
}
function familyOwner(actor: Actor, id: string) {
  const member = findMember(id);
  requireAccess(actor.id === id || canManageMember(actor, member));
  valid(!member.archived, "Cadastro arquivado.");
  return member;
}
export function saveFamily(actor: Actor, input: Input, requestedOwner: unknown) {
  const id = input.id === undefined ? randomUUID() : field(input.id, "familiar", true);
  const current = input.id === undefined ? undefined : one<Omit<CommunityFamily, "linkedToCell"> & { linkedToCell: number }>("SELECT * FROM family WHERE id=?", id);
  valid(input.id === undefined || current, "Familiar não encontrado.");
  const ownerId = field(requestedOwner ?? input.memberId ?? current?.memberId ?? actor.id, "titular", true);
  requireAccess(!current || current.memberId === ownerId);
  const owner = familyOwner(actor, ownerId);
  const name = field(input.name ?? current?.name, "nome", true);
  const relationship = field(input.relationship ?? current?.relationship, "parentesco", true);
  const phone = phoneNumber(input.phone ?? current?.phone ?? "", false);
  const birthday = field(input.birthday ?? current?.birthday ?? "", "nascimento");
  const status = choice(input.status ?? current?.status ?? "Ativo", ["Ativo", "Em acompanhamento"] as const, "o status");
  const linked = boolean(input.linkedToCell ?? Boolean(current?.linkedToCell));
  if (linked && !current?.linkedToCell) {
    valid(owner.cellId, "O titular precisa estar vinculado a uma célula.");
    valid(findCell(owner.cellId).vacancies > 0, "A célula não tem vaga para este familiar.");
  }
  run(`INSERT INTO family(id,memberId,name,relationship,phone,birthday,status,linkedToCell) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,relationship=excluded.relationship,phone=excluded.phone,
    birthday=excluded.birthday,status=excluded.status,linkedToCell=excluded.linkedToCell`,
    id, ownerId, name, relationship, phone, birthday, status, Number(linked));
  return id;
}
export function deleteFamily(actor: Actor, id: string) {
  const target = one<{ memberId: string }>("SELECT memberId FROM family WHERE id=?", id);
  valid(target, "Familiar não encontrado.");
  familyOwner(actor, target.memberId);
  run("DELETE FROM family WHERE id=?", id);
  return id;
}
