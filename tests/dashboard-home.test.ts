import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DashboardHome from "../src/components/dashboard/DashboardHome";
import type { AppSession } from "../src/lib/auth/session";

const session: AppSession = {name:"Admin",email:"admin@example.test",source:"staff",roles:["admin"]};
test("admin home prioritizes six working modules and three actionable counts",()=>{
  const html=renderToStaticMarkup(createElement(DashboardHome,{session,people:12,pendingOrders:3,pendingCells:2}));
  assert.match(html,/Pessoas cadastradas/);
  assert.match(html,/Pedidos a confirmar/);
  assert.match(html,/Solicitações de célula/);
  assert.equal((html.match(/data-module=/g)??[]).length,6);
  for(const path of ["members","cells","events","store","ebd","ministries"]) assert.match(html,new RegExp(`href="/dashboard/${path}"`));
  for(const text of ["Áreas da comunidade","Atividade recente","Disponível","Acesso de membro ativo","Integração de pagamentos","/dashboard/finance"]) assert.ok(!html.includes(text),text);
});
test("store manager home exposes only authorized shortcuts and counts",()=>{
  const html=renderToStaticMarkup(createElement(DashboardHome,{session:{...session,roles:["store_manager"]},people:99,pendingOrders:3,pendingCells:42}));
  assert.match(html,/Pedidos a confirmar/);
  assert.ok(!html.includes("Pessoas cadastradas"));
  assert.ok(!html.includes("Solicitações de célula"));
  assert.ok(!html.includes('href="/dashboard/members"'));
  assert.ok(!html.includes('href="/dashboard/entrepreneurs"'));
  assert.equal((html.match(/data-module=/g)??[]).length,1);
});
