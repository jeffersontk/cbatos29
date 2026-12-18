import { randomUUID } from "node:crypto";
import type { ExpansionRequest } from "../community/types";
import { one, run } from "./db";
import { findCell, findMember, managesCell, managesNetwork, type Actor } from "./records";
import { choice, count, field, requireAccess, valid } from "./validation";

type Input = Record<string, unknown>;
export function saveCell(actor: Actor, input: Input) {
  const current = input.id === undefined ? undefined : findCell(field(input.id, "célula", true));
  const networkId=input.networkId===undefined?(current?.networkId??null):input.networkId===null||input.networkId===""?null:field(input.networkId,"rede",true);
  if(networkId)valid(one("SELECT id FROM cell_networks WHERE id=?",networkId),"Rede não encontrada.");
  requireAccess(current ? managesCell(actor, current.id) : managesNetwork(actor,networkId));
  if(networkId!==(current?.networkId??null))requireAccess(managesNetwork(actor,networkId)&&(!current||managesNetwork(actor,current.networkId??null)));
  valid(!current?.archived, "Restaure a célula antes de editá-la.");
  const id = current?.id || randomUUID();
  const name = field(input.name ?? current?.name, "nome", true);
  const neighborhood = field(input.neighborhood ?? current?.neighborhood, "bairro", true);
  const postalCode=field(input.postalCode??current?.postalCode??"","CEP").replace(/\D/g,"");
  valid(!postalCode||/^\d{8}$/.test(postalCode),"Informe um CEP de 8 dígitos.");
  const capacity = count(input.capacity ?? current?.capacity, "a capacidade");
  const schedule = field(input.schedule ?? current?.schedule ?? "", "horário");
  const focus = field(input.focus ?? current?.focus ?? "", "foco", false, 1000);
  const rawLeader = input.leaderId === undefined ? current?.leaderId : input.leaderId;
  const leaderId = rawLeader == null || rawLeader === "" ? null : field(rawLeader, "líder", true);
  const rawCoLeader=input.coLeaderId===undefined?current?.coLeaderId:input.coLeaderId;
  const coLeaderId=rawCoLeader==null||rawCoLeader===""?null:field(rawCoLeader,"segundo líder",true);
  const assignsLeaders=actor.admin||actor.generalCellLeader||(actor.networkCoordinator&&managesNetwork(actor,current?.networkId??networkId));
  requireAccess(assignsLeaders || (leaderId === current?.leaderId && coLeaderId===(current?.coLeaderId??null)));
  valid(!coLeaderId || (!!leaderId&&coLeaderId!==leaderId),"Selecione duas contas distintas, ou somente a liderança principal.");
  const extraInput=input.additionalLeaderIds??current?.additionalLeaderIds??[];
  valid(Array.isArray(extraInput)&&extraInput.length<=20,"Selecione até 20 lideranças adicionais.");
  const additionalLeaderIds=[...new Set(extraInput.map(value=>field(value,"liderança",true)))].filter(id=>id!==leaderId&&id!==coLeaderId);
  requireAccess(assignsLeaders || JSON.stringify([...additionalLeaderIds].sort())===JSON.stringify([...(current?.additionalLeaderIds??[])].sort()));
  valid(!additionalLeaderIds.length||!!leaderId,"Defina a primeira liderança.");
  for(const account of [leaderId,coLeaderId,...additionalLeaderIds].filter((id):id is string=>!!id)) {
    const leader = findMember(account);
    valid(leader.approved && !leader.archived && (leader.roles.includes("cell_leader") || leader.roles.includes("admin")), "Selecione um líder de célula aprovado.");
  }
  valid(!one("SELECT id FROM cells WHERE name=? AND id<>?", name, id), "Já existe uma célula com este nome.");
  valid(!current || current.members + current.familyCount <= capacity, "A capacidade deve comportar todos os participantes.");
  run(`INSERT INTO cells(id,name,neighborhood,capacity,schedule,focus,leaderId,coLeaderId,networkId) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,neighborhood=excluded.neighborhood,capacity=excluded.capacity,
    schedule=excluded.schedule,focus=excluded.focus,leaderId=excluded.leaderId,coLeaderId=excluded.coLeaderId,networkId=excluded.networkId`, id, name, neighborhood, capacity, schedule, focus, leaderId,coLeaderId,networkId);
  run("UPDATE cells SET postalCode=? WHERE id=?",postalCode,id);
  run("DELETE FROM cell_additional_leaders WHERE cellId=?",id);
  for(const memberId of additionalLeaderIds)run("INSERT INTO cell_additional_leaders VALUES(?,?)",id,memberId);
  return id;
}
export function archiveCell(actor: Actor, id: string, archived: boolean) {
  requireAccess(managesCell(actor, id));
  const cell = findCell(id);
  valid(archived||!one("SELECT sourceId FROM cell_merge_aliases WHERE sourceId=?",id),"Este registro foi consolidado. Edite a célula oficial.");
  valid(!archived || !cell.members, "Transfira os participantes antes de arquivar a célula.");
  if (archived) run("UPDATE cell_requests SET status='rejected' WHERE cellId=? AND status='pending'", id);
  if(!archived) {
    const existing=[cell.leaderId,cell.coLeaderId,...(cell.additionalLeaderIds??[])].filter((id):id is string=>!!id);
    const eligible=existing.filter(account=>{
      const leader=findMember(account);
      return leader.approved&&!leader.archived&&leader.roles.some(role=>role==="admin"||role==="cell_leader");
    });
    if(eligible.length!==existing.length) {
      requireAccess(actor.admin||actor.generalCellLeader);
      run("UPDATE cells SET leaderId=?,coLeaderId=? WHERE id=?",eligible[0]??null,eligible[1]??null,id);
      run("DELETE FROM cell_additional_leaders WHERE cellId=?",id);
      for(const memberId of eligible.slice(2))run("INSERT INTO cell_additional_leaders VALUES(?,?)",id,memberId);
    }
  }
  run("UPDATE cells SET archived=? WHERE id=?", Number(archived), id);
  return id;
}
function ensureSpace(memberId: string, cellId: string) {
  const cell = findCell(cellId);
  const linked = one<{ n: number }>("SELECT count(*) n FROM family WHERE memberId=? AND linkedToCell=1", memberId)!.n;
  valid(!cell.archived, "Esta célula está arquivada.");
  valid(cell.vacancies >= 1 + linked, "Vagas insuficientes para o membro e seus familiares vinculados.");
}
function transfer(memberId: string, currentCell: string | null, next: string | null) {
  if (currentCell !== next && next) ensureSpace(memberId, next);
  run("UPDATE members SET cellId=? WHERE id=?", next, memberId);
  if (!next) run("UPDATE family SET linkedToCell=0 WHERE memberId=?", memberId);
  run("UPDATE cell_requests SET status='rejected' WHERE memberId=? AND status='pending'", memberId);
}
export function assignCell(actor: Actor, memberId: string, destination: unknown) {
  const next = destination === null ? null : field(destination, "célula", true);
  const member = findMember(memberId);
  requireAccess(actor.admin || actor.generalCellLeader || (actor.cellLeader && member.cellId && managesCell(actor, member.cellId) && (!next || managesCell(actor, next))));
  valid(member.approved && !member.archived, "Selecione um membro aprovado e ativo.");
  transfer(memberId, member.cellId, next);
  return memberId;
}
export function requestCell(actor: Actor, cellId: string) {
  requireAccess(actor.member.approved);
  valid(actor.member.cellId !== cellId, "Você já participa desta célula.");
  valid(!one("SELECT id FROM cell_requests WHERE memberId=? AND status='pending'", actor.id), "Você já tem uma solicitação pendente.");
  ensureSpace(actor.id, cellId);
  const id = randomUUID();
  run("INSERT INTO cell_requests(id,memberId,cellId,createdAt) VALUES(?,?,?,?)", id, actor.id, cellId, new Date().toISOString());
  return id;
}
export function reviewCell(actor: Actor, id: string, approved: boolean) {
  const row = one<{ memberId: string; cellId: string }>("SELECT memberId,cellId FROM cell_requests WHERE id=? AND status='pending'", id);
  valid(row, "Solicitação pendente não encontrada.");
  requireAccess(managesCell(actor, row.cellId));
  if (approved) {
    const member = findMember(row.memberId);
    requireAccess(actor.admin||actor.generalCellLeader||!member.cellId||managesCell(actor,member.cellId));
    valid(member.approved && !member.archived, "O cadastro precisa estar aprovado e ativo.");
    transfer(row.memberId, member.cellId, row.cellId);
  }
  run("UPDATE cell_requests SET status=? WHERE id=?", approved ? "approved" : "rejected", id);
  return id;
}
export function saveExpansion(actor: Actor, input: Input) {
  requireAccess(actor.admin || actor.cellLeader);
  const id = input.id === undefined ? randomUUID() : field(input.id, "solicitação", true);
  const current = input.id === undefined ? undefined : one<ExpansionRequest>("SELECT * FROM expansion WHERE id=?", id);
  valid(input.id === undefined || current, "Solicitação não encontrada.");
  requireAccess(!current || actor.admin);
  const status = choice(input.status ?? current?.status ?? "Em análise", ["Em análise", "Em andamento", "Aprovado", "Encerrado", "Rejeitado"] as const, "o status");
  requireAccess(actor.admin || status === "Em análise");
  const neighborhood = field(input.neighborhood ?? current?.neighborhood, "bairro", true);
  const people = count(input.interestedPeople ?? current?.interestedPeople, "o número de interessados");
  const leader = field(input.potentialLeader ?? current?.potentialLeader ?? "", "possível líder");
  run(`INSERT INTO expansion(id,createdBy,neighborhood,interestedPeople,potentialLeader,status) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET neighborhood=excluded.neighborhood,interestedPeople=excluded.interestedPeople,
    potentialLeader=excluded.potentialLeader,status=excluded.status`, id, actor.id, neighborhood, people, leader, status);
  return id;
}
