import { randomBytes, randomUUID } from "node:crypto";
import { hasAnyRole, type AppSession, type AppUserRole } from "../../auth/session";
import { resolveSession } from "../auth";
import { actorFor, findMember, type Actor } from "../records";
import { one, run } from "../db";
import { CommunityError, field, requireAccess, valid } from "../validation";

export type Credential = AppSession | string;
export type Input = Record<string, unknown>;
export function currentActor(credential: Credential) {
  if (!credential) throw new CommunityError("Entre para continuar.", 401);
  return typeof credential === "string" ? actorFromToken(credential) : actorFor(credential);
}
export function actorFromToken(token: string) {
  const session = typeof token === "string" ? resolveSession(token) : null;
  if (!session) throw new CommunityError("Entre para continuar.", 401);
  return actorFor(session);
}
export function hasRole(actor: Actor, roles: AppUserRole[]) {
  return actor.member.approved && hasAnyRole(actor.member, roles);
}
export const eventManager = (actor: Actor) =>
  hasRole(actor, ["admin", "cells_general_leader", "network_coordinator", "ministries_general_leader", "ministry_leader", "ebd_teacher"]);
export const teacher = (actor: Actor, teacherId: string, classId?: string) =>
  actor.admin || (hasRole(actor, ["ebd_teacher"]) && (actor.id === teacherId || Boolean(classId && one('SELECT 1 FROM ebd_class_teachers WHERE classId=? AND memberId=?',classId,actor.id))));
export const leader = (actor: Actor, leaderId: string) =>
  actor.admin || hasRole(actor, ["ministries_general_leader"]) || (actor.id === leaderId && hasRole(actor, ["ministry_leader", "ministry_subleader"]));
export function eligibleMember(id: string, roles?: AppUserRole[]) {
  const m = findMember(id);
  valid(
    m.approved && !m.archived && (!roles || hasAnyRole(m, roles)),
    "Selecione um membro ativo com o papel adequado.",
  );
  return m;
}
export function activeSelf(actor: Actor) {
  requireAccess(actor.member.approved);
}
export const identifier = (value: unknown) => field(value, "identificador", true, 100);
export const code = () => randomBytes(6).toString("hex").toUpperCase();
export const now = () => new Date().toISOString();
export function audit(actor: Actor, action: string, target: string) {
  run("INSERT INTO audit VALUES(?,?,?,?,?)", randomUUID(), actor.id, action, target, now());
}
export function getRow<T>(table: string, id: string) {
  const row = one<T>(`SELECT * FROM ${table} WHERE id=?`, id);
  valid(row, "Registro não encontrado.");
  return row;
}
export function previous<T>(table: string, input: Input) {
  return input.id === undefined ? undefined : getRow<T>(table, identifier(input.id));
}
export function day(value: unknown) {
  const text = field(value, "data", true, 10);
  valid(/^\d{4}-\d{2}-\d{2}$/.test(text), "Informe uma data válida.");
  const parsed = new Date(text + "T00:00:00Z");
  valid(
    Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text,
    "Informe uma data válida.",
  );
  return text;
}
export function instant(value: unknown) {
  const text = field(value, "data e hora", true, 40);
  valid(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(text),
    "Informe data e hora com fuso horário.",
  );
  day(text.slice(0, 10));
  const date = new Date(text);
  valid(Number.isFinite(date.getTime()), "Data e hora inválidas.");
  return date.toISOString();
}
export function interval(start: unknown, end: unknown) {
  const startAt = instant(start),
    endAt = instant(end);
  valid(endAt > startAt, "O término deve ser posterior ao início.");
  return { startAt, endAt };
}
