import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { AppSession } from "@/lib/auth/session";
import type { CommunityCell, CommunityMember, CommunitySnapshot } from "@/lib/community/types";
import MemberDashboardClient from "./MemberDashboardClient";

const member: CommunityMember = {
  id: "member-portal", name: "Pessoa do Portal", email: "conta@exemplo.com", phone: "123456789",
  birthday: "10 de janeiro", neighborhood: "Centro", status: "Ativo", journeyStep: "Integração",
  joinedAt: "2026-11-01", ebdClass: "", cell: "Célula cadastrada", ministries: [],
  approved: true, archived: false, roles: ["member_common"], cellId: "current-cell",
};

const session: AppSession = {
  memberId: member.id, name: member.name, email: member.email, roles: member.roles, source: "signup",
};

const cell: CommunityCell = {
  id: "current-cell", name: "Célula cadastrada", neighborhood: "Centro", leaders: "Liderança",
  leaderId: null, schedule: "Segunda às 20h", focus: "Famílias", capacity: 10, archived: false,
  members: 3, familyCount: 2, vacancies: 5,
};

const anotherCell = { ...cell, id: "another-cell", name: "Célula solicitada" };

function renderPortal(overrides: Partial<CommunitySnapshot> = {}, view:"profile"|"cells"="profile") {
  const snapshot: CommunitySnapshot = {
    members: [member], cells: [cell, anotherCell], family: [], requests: [], expansionRequests: [],
    profileChanges: [], audit: [], ...overrides,
  };

  return renderToStaticMarkup(createElement(MemberDashboardClient, { session, snapshot, view }));
}

test("a pending cell request preserves the current connection and counts household occupancy", () => {
  const markup = renderPortal({
    requests: [{
      id: "pending-request", memberId: member.id, memberName: member.name, cellId: anotherCell.id,
      cellName: anotherCell.name, status: "pending", createdAt: "2026-11-23T19:00:00.000Z",
    }],
  },"cells");

  assert.match(markup, /Vínculo atual[\s\S]*Célula cadastrada/);
  assert.doesNotMatch(markup, /5 de 10 pessoas/);
  assert.match(markup, /<button[^>]* disabled=""[^>]*>Solicitar transferência<\/button>/);
  assert.match(markup, /Seu vínculo permanece na célula acima/);
});

test("a newly registered account has immediate access to profile, family and cell requests", () => {
  const markup = renderPortal({ members: [{ ...member, cellId: null, cell: "" }] });

  assert.doesNotMatch(markup, /Atualizar dados|Familiares cadastrados/);
  assert.match(markup, /<button(?![^>]* disabled="")[^>]*>Salvar perfil<\/button>/);
  assert.match(markup, /<button(?![^>]* disabled="")[^>]*>Adicionar familiar<\/button>/);
  assert.match(renderPortal({members:[{...member,cellId:null,cell:""}]},"cells"), /<button(?![^>]* disabled="")[^>]*>Solicitar vínculo<\/button>/);
  assert.doesNotMatch(markup, /Aguarde a aprovação do cadastro/);
});

test("the profile starts Google account linking and shows the result", () => {
  const snapshot: CommunitySnapshot = {
    members: [member], cells: [cell], family: [], requests: [], expansionRequests: [], profileChanges: [], audit: [],
  };
  const props = { session, snapshot, view: "profile" as const, googleConfigured:true, googleLinkResult: "linked" as const };
  const markup = renderToStaticMarkup(createElement(MemberDashboardClient, props));

  assert.match(markup, /href="\/auth\/google\?mode=link&amp;next=\/portal\/conta"[^>]*>Conectar conta Google<\/a>/);
  assert.match(markup, /mesmo e-mail de acesso/);
  assert.match(markup, /role="status"[^>]*>Conta Google conectada\./);
});

test("a pending email change shows the requested address alongside the current login", () => {
  const markup = renderPortal({
    profileChanges: [{ id: "profile-request", memberId: member.id, memberName: member.name,
      email: "novo@exemplo.com", status: "pending" }],
  });

  assert.match(markup, /E-mail de acesso[\s\S]*conta@exemplo\.com/);
  assert.match(markup, /novo@exemplo\.com[\s\S]*Alteração pendente/);
});


test("home keeps settings in the profile page for common members and cell leaders", () => {
  const snapshot: CommunitySnapshot = {members: [member], cells: [cell], family: [], requests: [], expansionRequests: [], profileChanges: [], audit: []};
  for (const roles of [["member_common"], ["cell_leader"], ["ministry_leader"]] as AppSession["roles"][]) {
    const markup = renderToStaticMarkup(createElement(MemberDashboardClient, {session: {...session, roles}, snapshot}));
    assert.doesNotMatch(markup, /Trocar de área|Gestão da igreja/);
    assert.doesNotMatch(markup, /Salvar perfil|Adicionar familiar|Familiares cadastrados|E-MAIL DE ACESSO|Mostrar meu aniversário/);
    assert.match(markup, /sua participação e os próximos encontros/);
  }
});


test("linked members see only their cell and open transfer choices on demand", () => {
  const markup = renderPortal({},"cells");
  assert.match(markup, /Célula cadastrada/);
  assert.match(markup, /Solicitar transferência/);
  assert.doesNotMatch(markup, /Buscar por bairro|Célula solicitada|Encontrar uma célula|Familiares cadastrados|Solicitações de célula pendentes/);
});

test("members without a cell retain discovery and neighborhood search", () => {
  const markup = renderPortal({members:[{...member,cellId:null,cell:""}]},"cells");
  assert.match(markup, /Buscar por nome, bairro ou liderança/);
  assert.match(markup, /Encontrar uma célula/);
  assert.doesNotMatch(markup, /Solicitar transferência/);
});


test("cell participants are restricted to the current cell and paginated with names only", () => {
  const markup = renderPortal({ cellParticipants: [
    ...Array.from({length: 11}, (_, index) => ({id: "person-" + index, name: "Integrante " + index, cellId: cell.id, isLeader: index === 0})),
    {id: "outsider", name: "Pessoa de outra célula", cellId: anotherCell.id, isLeader: false},
  ] },"cells");
  assert.match(markup, /Integrante 0/);
  assert.match(markup, /Integrante 9/);
  assert.doesNotMatch(markup, /Integrante 10|Pessoa de outra célula|person-0/);
  assert.match(markup, /Próxima página de Integrantes da minha célula/);
  assert.doesNotMatch(markup, /Gerenciar minhas células/);
  assert.doesNotMatch(renderPortal({canManageOwnCells: true},"cells"), /Gerenciar minhas células/);
});

test("the cells view reuses the cell widget and home does not repeat the navigation", () => {
  const snapshot: CommunitySnapshot = {members: [member], cells: [cell], family: [], requests: [], expansionRequests: [], profileChanges: [], audit: []};
  const cellsMarkup = renderToStaticMarkup(createElement(MemberDashboardClient, {session, snapshot, view: "cells"}));
  assert.match(cellsMarkup, /Minha célula/);
  assert.doesNotMatch(cellsMarkup, /Salvar perfil|Adicionar familiar|Atividades do membro/);
  const home = renderToStaticMarkup(createElement(MemberDashboardClient, {session, snapshot}));
  assert.match(home, /Olá,/);
  assert.doesNotMatch(home, /Acessos do portal|Trocar de área|Eventos e calendário/);
});

test("profile does not duplicate cell operations from its dedicated module",()=>{
 const html=renderPortal();
 assert.doesNotMatch(html,/Solicitar transferência|Gerenciar minhas células|Integrantes da minha célula/);
});

test("home directs recipients to pending family requests without exposing another profile",()=>{
 const snapshot:CommunitySnapshot={members:[member],cells:[],family:[],requests:[],expansionRequests:[],profileChanges:[],audit:[],familyLinks:[{id:"link",memberId:"parent",memberName:"Pessoa que convida",relativeId:member.id,relativeName:member.name,relationship:"Outro familiar",status:"pending",createdAt:"2026-12-12T12:00:00Z"}]};
 const html=renderToStaticMarkup(createElement(MemberDashboardClient,{session,snapshot}));
 assert.match(html,/Revisar solicitações/);assert.match(html,/href="\/portal\/conta#minha-familia"/);
 assert.doesNotMatch(html,/Pessoa que convida/);
});
