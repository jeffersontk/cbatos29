import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CellsManagementClient from "../src/components/dashboard/CellsManagementClient";
import type { CommunityCell, CommunitySnapshot } from "../src/lib/community/types";

const cell: CommunityCell = { id: "own", name: "Célula própria", neighborhood: "Centro", leaders: "Líder", leaderId: "other", coLeaderId: "viewer", schedule: "Quarta", focus: "", capacity: 15, archived: false, members: 0, familyCount: 0, vacancies: 15, networkId: "blue" };
const snapshot: CommunitySnapshot = { members: [], cells: [cell, { ...cell, id: "other", name: "Célula fora do escopo", leaderId: "viewer", coLeaderId: null }], family: [], requests: [], expansionRequests: [], profileChanges: [], audit: [], networks: [{ id: "blue", name: "Rede Azul", color: "blue", coordinatorIds: ["viewer"], coordinatorNames: ["Coordenador"] }] };
function render(data: CommunitySnapshot, isAdmin = false) { return renderToStaticMarkup(createElement(CellsManagementClient, { initialData: data, isAdmin, memberId: "viewer" })); }

test("cell leadership capabilities are authoritative even when legacy ownership differs", () => {
  const html = render({ ...snapshot, cellLeadership: { canCreateCells: true, canAssignLeaders: true, canManageNetworks: false, managedCellIds: ["own"] } });
  assert.match(html, /Célula própria/);
  assert.doesNotMatch(html, /Célula fora do escopo/);
  assert.match(html, /Nova célula/);
  assert.match(html, /Filtrar por rede|Rede Azul/);
  assert.doesNotMatch(html, /Nova rede|Redes de células/);
});

test("general leadership can manage networks without an admin prop", () => {
  const html = render({ ...snapshot, cellLeadership: { canCreateCells: true, canAssignLeaders: true, canManageNetworks: true, managedCellIds: ["own", "other"] } });
  assert.match(html, /Nova rede|Redes de células/);
  assert.match(html, /Célula fora do escopo/);
});

test("legacy snapshots include both independently assigned leaders", () => {
  const html = render(snapshot);
  assert.match(html, /Célula própria/);
  assert.match(html, /Célula fora do escopo/);
  assert.doesNotMatch(html, /Nova célula|Nova rede/);
});

test("a foreign network from local leadership does not expose coordinator creation", () => {
  const data: CommunitySnapshot = { ...snapshot, networks: snapshot.networks?.map((network) => ({ ...network, coordinatorIds: ["someone-else"] })), cellLeadership: { canCreateCells: true, canAssignLeaders: true, canManageNetworks: false, managedCellIds: ["own"] } };
  assert.doesNotMatch(render(data), /Nova célula|Nova rede/);
});
