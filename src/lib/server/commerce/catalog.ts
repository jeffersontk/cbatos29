import { randomUUID } from "node:crypto";
import type { Enterprise, StoreProduct } from "../../commerce/types";
import { getRow, identifier, instant, now, previous, type Input } from "../activities/shared";
import { one, run } from "../db";
import { findMember, type Actor } from "../records";
import { boolean, choice, emailAddress, field, phoneNumber, requireAccess, valid } from "../validation";
import { managesStore } from "./snapshot";

function integer(value: unknown, label: string, min = 0, max = 100000) {
  valid(
    typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max,
    `Revise ${label}.`,
  );
  return value;
}
export function saveProduct(actor: Actor, input: Input) {
  requireAccess(managesStore(actor));
  const old = previous<StoreProduct>("store_products", input);
  const p = { ...old, ...input };
  const id = old?.id ?? randomUUID();
  const name = field(p.name, "nome", true);
  const description = field(p.description ?? "", "descrição", false, 3000);
  const category = field(p.category, "categoria", true);
  const price = integer(p.priceCents, "o preço em centavos", 0, 100000000);
  const stock = integer(p.stock ?? 0, "o estoque");
  const enabled =
    input.preorderEnabled === undefined ? !!old?.preorderEnabled : boolean(input.preorderEnabled);
  const rules = field(p.preorderRules ?? "", "regras da encomenda", enabled, 3000);
  const deadline =
    p.preorderDeadline == null || p.preorderDeadline === "" ? null : instant(p.preorderDeadline);
  const capacity = integer(p.preorderCapacity ?? 0, "a capacidade das encomendas");
  const lead = integer(p.preorderLeadDays ?? 0, "o prazo de retirada", 0, 3650);
  const min = integer(p.preorderMinQty ?? 1, "a quantidade mínima", 1);
  const max = integer(p.preorderMaxQty ?? 1, "a quantidade máxima", min);
  valid(capacity >= (old?.preorderReserved ?? 0), "A capacidade deve comportar as encomendas já recebidas.");
  valid(!enabled || capacity >= min, "A capacidade deve comportar a quantidade mínima.");
  const changed =
    old &&
    (old.priceCents !== price ||
      !!old.preorderEnabled !== enabled ||
      old.preorderRules !== rules ||
      old.preorderDeadline !== deadline ||
      old.preorderCapacity !== capacity ||
      old.preorderLeadDays !== lead ||
      old.preorderMinQty !== min ||
      old.preorderMaxQty !== max);
  const version = (old?.rulesVersion ?? 1) + Number(!!changed);
  run(
    `INSERT INTO store_products(id,name,description,category,priceCents,stock,preorderEnabled,preorderRules,
    preorderDeadline,preorderCapacity,preorderLeadDays,preorderMinQty,preorderMaxQty,rulesVersion)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,
    category=excluded.category,priceCents=excluded.priceCents,stock=excluded.stock,preorderEnabled=excluded.preorderEnabled,
    preorderRules=excluded.preorderRules,preorderDeadline=excluded.preorderDeadline,preorderCapacity=excluded.preorderCapacity,
    preorderLeadDays=excluded.preorderLeadDays,preorderMinQty=excluded.preorderMinQty,preorderMaxQty=excluded.preorderMaxQty,
    rulesVersion=excluded.rulesVersion`,
    id,
    name,
    description,
    category,
    price,
    stock,
    Number(enabled),
    rules,
    deadline,
    capacity,
    lead,
    min,
    max,
    version,
  );
  return id;
}
export function archiveProduct(actor: Actor, input: Input) {
  requireAccess(managesStore(actor));
  const product = getRow<StoreProduct>("store_products", identifier(input.id));
  run("UPDATE store_products SET archived=? WHERE id=?", Number(boolean(input.archived)), product.id);
  return product.id;
}
function webAddress(value: unknown) {
  const text = field(value ?? "", "link", false, 2048);
  if (!text) return "";
  const parsed = URL.parse(text);
  valid(
    parsed && ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password,
    "Informe um endereço http ou https válido.",
  );
  return parsed.href;
}
export function saveEnterprise(actor: Actor, input: Input) {
  requireAccess(actor.member.churchMember && actor.member.entrepreneurVerified);
  const old = previous<Enterprise>("enterprises", input);
  requireAccess(!old || (old.ownerId === actor.id && old.status !== "archived"));
  requireAccess(input.ownerId === undefined || input.ownerId === actor.id);
  const p = { ...old, ...input };
  const status = choice(p.status ?? "draft", ["draft", "published"] as const, "a publicação");
  const name = field(p.name, "nome", true);
  const category = field(p.category ?? "", "categoria", status === "published");
  const description = field(p.description ?? "", "descrição", status === "published", 3000);
  const email = p.email ? emailAddress(p.email) : "";
  const id = old?.id ?? randomUUID();
  run(
    `INSERT INTO enterprises(id,ownerId,name,category,description,phone,email,website,instagram,neighborhood,status,updatedAt)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,category=excluded.category,
    description=excluded.description,phone=excluded.phone,email=excluded.email,website=excluded.website,instagram=excluded.instagram,
    neighborhood=excluded.neighborhood,status=excluded.status,updatedAt=excluded.updatedAt`,
    id,
    actor.id,
    name,
    category,
    description,
    phoneNumber(p.phone ?? "", false),
    email,
    webAddress(p.website),
    webAddress(p.instagram),
    field(p.neighborhood ?? "", "bairro"),
    status,
    now(),
  );
  return id;
}
export function archiveEnterprise(actor: Actor, input: Input) {
  const e = getRow<Enterprise>("enterprises", identifier(input.id));
  requireAccess(
    actor.admin || (actor.member.churchMember && actor.member.entrepreneurVerified && e.ownerId === actor.id),
  );
  run("UPDATE enterprises SET status='archived',updatedAt=? WHERE id=?", now(), e.id);
  return e.id;
}
export function verifyMembership(actor: Actor, input: Input) {
  requireAccess(actor.admin);
  const member = findMember(identifier(input.id));
  const verified = boolean(input.entrepreneurVerified),
    church = boolean(input.churchMember);
  valid(
    !member.archived && (!verified || church),
    "A verificação de empreendedor exige vínculo ativo com a igreja.",
  );
  run(
    "UPDATE members SET churchMember=?, entrepreneurVerified=? WHERE id=?",
    Number(church),
    Number(verified),
    member.id,
  );
  if (verified) run("UPDATE entrepreneur_requests SET status='approved' WHERE memberId=? AND status='pending'", member.id);
  return member.id;
}

export function requestEntrepreneur(actor: Actor) {
  requireAccess(actor.member.churchMember && !actor.member.entrepreneurVerified);
  run("INSERT INTO entrepreneur_requests(memberId,status,createdAt) VALUES(?,'pending',?) ON CONFLICT(memberId) DO UPDATE SET status='pending',createdAt=excluded.createdAt WHERE entrepreneur_requests.status<>'pending'", actor.id, now());
  return actor.id;
}
export function reviewEntrepreneur(actor: Actor, input: Input) {
  requireAccess(actor.admin);
  const id = identifier(input.id);
  const decision = choice(input.decision, ['approved','rejected'] as const, 'a decisão');
  valid(!!one("SELECT memberId FROM entrepreneur_requests WHERE memberId=? AND status='pending'", id), 'Solicitação não está pendente.');
  const member = findMember(id);
  valid(!member.archived && !!member.churchMember, 'É necessário vínculo ativo com a igreja.');
  run('UPDATE members SET entrepreneurVerified=? WHERE id=?', Number(decision==='approved'), id);
  run('UPDATE entrepreneur_requests SET status=? WHERE memberId=?', decision, id);
  return id;
}
