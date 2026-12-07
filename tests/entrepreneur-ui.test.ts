import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import EntrepreneurShowcaseClient from "../src/components/commerce/EntrepreneurShowcaseClient";
import EntrepreneurPortalClient from "../src/components/commerce/EntrepreneurPortalClient";
import EnterpriseManagementClient from "../src/components/commerce/EnterpriseManagementClient";
import type { CommerceSnapshot, CommerceViewer, Enterprise } from "../src/lib/commerce/types";

const published: Enterprise = {
  id: "directory-entry", ownerId: "other", ownerName: "Responsável de outro perfil",
  name: "Padaria do Bairro", category: "Alimentação", description: "Pães e bolos",
  neighborhood: "Centro", phone: "+55 (11) 98765-4321", email: "contato@padaria.example",
  website: "https://padaria.example/", instagram: "javascript:alert(1)",
  status: "published", updatedAt: "2026-11-25T00:00:00.000Z",
};
const ownDraft: Enterprise = {
  ...published, id: "own-draft", ownerId: "viewer", name: "Rascunho de costura",
  category: "Costura", status: "draft", phone: "", email: "", website: "", instagram: "",
};
const otherDraft: Enterprise = { ...ownDraft, id: "other-draft", ownerId: "other", name: "Rascunho de outro perfil" };

function snapshot(overrides: Partial<CommerceViewer> = {}): CommerceSnapshot {
  return {
    products: [], orders: [], events: [], tickets: [], people: [], pickupLocation: "",
    enterprises: [published, otherDraft], ownEnterprises: [ownDraft],
    viewer: { id: "viewer", churchMember: true, entrepreneurVerified: true, canManageStore: false,
      canManageEvents: false, admin: false, ...overrides },
  };
}

test("an entrepreneur verification alone cannot expose the directory or enable editing", () => {
  const initialData = snapshot({ churchMember: false });
  const page = renderToStaticMarkup(createElement(EntrepreneurPortalClient, { initialData }));
  const showcase = renderToStaticMarkup(createElement(EntrepreneurShowcaseClient, {initialData}));
  assert.match(showcase, /vínculo/);
  assert.doesNotMatch(showcase, /Padaria do Bairro/);
  assert.match(page, /Rascunho de costura/);
  assert.doesNotMatch(page, /Padaria do Bairro|contato@padaria\.example|Editar negócio|Novo negócio/);
});

test("verified church members see published business contacts but never another owner's draft or unsafe links", () => {
  const initialData = snapshot({ entrepreneurVerified: false });
  const page = renderToStaticMarkup(createElement(EntrepreneurShowcaseClient, { initialData }));
  assert.match(page, /Padaria do Bairro/);
  assert.match(page, /https:\/\/wa.me\/5511987654321/);
  assert.match(page, /Comentários/);
  assert.doesNotMatch(page, /Meus negócios|Atualizar/);
  assert.match(page, /href="tel:\+5511987654321"/);
  assert.match(page, /href="mailto:contato@padaria\.example"/);
  assert.match(page, /href="https:\/\/padaria\.example\/"/);
  assert.doesNotMatch(page, /javascript:|Rascunho de outro perfil|Responsável de outro perfil|Editar negócio|Novo negócio/);
});

test("an entrepreneur with both verifications can create a business and edit their own draft", () => {
  const page = renderToStaticMarkup(createElement(EntrepreneurPortalClient, { initialData: snapshot() }));
  assert.match(page, /Novo negócio/);
  assert.match(page, /Editar negócio[^>]+Rascunho de costura/);
  assert.doesNotMatch(page, /Editar negócio[^>]+Padaria do Bairro/);
});

test("admin moderation can archive an entry without an approval action", () => {
  const initialData = snapshot({ admin: true, churchMember: false, entrepreneurVerified: false });
  const page = renderToStaticMarkup(createElement(EnterpriseManagementClient, { initialData }));
  assert.match(page, /Padaria do Bairro/);
  assert.match(page, /Arquivar[^>]+Padaria do Bairro/);
  assert.doesNotMatch(page, /Aprovar/);
});
