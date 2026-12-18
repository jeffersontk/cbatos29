import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import CheckoutPanel from "../src/components/commerce/CheckoutPanel";
import OrderReceipt from "../src/components/commerce/OrderReceipt";
import StorefrontClient from "../src/components/commerce/StorefrontClient";
import {ProductPurchaseDetails} from "../src/components/commerce/StoreCatalog";
import StoreManagementClient from "../src/components/commerce/StoreManagementClient";
import type { CommerceSnapshot, StoreOrder } from "../src/lib/commerce/types";

const data: CommerceSnapshot = {
  products: [{
    id: "book", name: "Livro de estudos", description: "Material do curso", category: "Livros",
    priceCents: 3050, stock: 2, archived: false, preorderEnabled: true,
    preorderRules: "Retirada no sábado", preorderDeadline: "2099-12-15T13:00:00.000Z",
    preorderCapacity: 12, preorderReserved: 3, preorderLeadDays: 4, preorderMinQty: 2,
    preorderMaxQty: 5, rulesVersion: 3,
  }],
  orders: [],
  events: [{
    id: "workshop", title: "Oficina da igreja", description: "Uma tarde de estudos", location: "Salão",
    startAt: "2099-12-20T14:00:00.000Z", endAt: "2099-12-20T15:00:00.000Z",
    capacity: 10, available: 10, admission: "paid_public", priceCents: 7000,
  }],
  tickets: [], enterprises: [], ownEnterprises: [], people: [], viewer: null,
  pickupLocation: "Recepção da igreja",
};

const readyOrder: StoreOrder = {
  id: "order", code: "PED-123", memberId: null, customerName: "Maria",
  customerEmail: "maria@example.test", customerPhone: "11999999999", notes: "Entregar à tarde",
  totalCents: 6100, status: "ready", createdAt: "2026-11-25T13:00:00.000Z",
  pickupInstructions: "Buscar na recepção", pickupCode: "RET-123",
  items: [{
    id: "line", orderId: "order", kind: "product", productId: "book", eventId: null,
    name: "Livro de estudos", mode: "preorder", quantity: 2, unitPriceCents: 3050,
    rulesSnapshot: "Retirada no sábado", estimatedPickupAt: "2026-11-29T13:00:00.000Z",
  }],
};

test("the guest storefront shows product prices and a separate cart without checkout fields in the catalog", () => {
  const page = renderToStaticMarkup(createElement(StorefrontClient, { initialData: data, initialTime: Date.parse("2026-11-25T13:00:00Z") }));
  assert.match(page, /Livro de estudos/);
  assert.match(page, /R\$\s*30,50/);
  assert.match(page, /Carrinho/);
  assert.match(page, /Ver produto/);
  assert.match(page, /ingressos/i);
  assert.match(page, /Em destaque/);
  assert.match(page, /Itens de Livros/);
  assert.match(page, /Próximos em Em destaque/);
  assert.doesNotMatch(page, /<select/);
  assert.doesNotMatch(page, /type="search"/);
  assert.doesNotMatch(page, /name="phone"/);
  assert.doesNotMatch(page, /Atualizar catálogo/);
});

test("product details retain preorder rules and quantity limits, closing orders after their deadline", () => {
  const props={product:data.products[0],cart:[],add:()=>{},asOf:Date.parse('2026-11-25T13:00:00Z')};
  const details=renderToStaticMarkup(createElement(ProductPurchaseDetails,props));
  assert.match(details,/Retirada no sábado/);
  assert.match(details,/<input(?=[^>]*type="number")(?=[^>]*min="2")(?=[^>]*max="5")[^>]*>/);
  const closed=renderToStaticMarkup(createElement(ProductPurchaseDetails,{...props,asOf:Date.parse('2100-01-01T13:00:00Z')}));
  assert.match(closed,/Prazo de encomenda encerrado/);
  assert.doesNotMatch(closed,/Adicionar encomenda/);
});

test("guest checkout requires explicit acceptance of each current preorder version", () => {
  const page = renderToStaticMarkup(createElement(CheckoutPanel, {
    data,
    cart: [{ kind: "product", productId: "book", mode: "preorder", quantity: 2 }, { kind: "event", eventId: "workshop", quantity: 1 }],
    busy: false,
    onBusyChange: () => {},
    onRemove: () => {},
    onSuccess: () => {},
  }));
  assert.match(page, /<form\b[^>]*\bmethod="post"/);
  assert.match(page, /<input(?=[^>]*type="checkbox")(?=[^>]*required)(?=[^>]*value="3")(?=[^>]*name="product:book:preorder")[^>]*>/);
  assert.match(page, /R\$\s*131,00/);
  assert.match(page, /Você pode pedir como visitante/);
});

test("the store manager can validate pickup without rendering the pickup code", () => {
  const page = renderToStaticMarkup(createElement(StoreManagementClient, {
    initialData: {
      ...data, orders: [readyOrder],
      viewer: { id: "manager", churchMember: false, entrepreneurVerified: false, canManageStore: true, canManageEvents: false, admin: false },
    },
  }));
  assert.match(page, /maria@example\.test/);
  assert.match(page, /Pedido pronto para retirada/);
  assert.match(page, /name="pickupCode"/);
  assert.doesNotMatch(page, /RET-123/);
});

test("the receipt preserves preorder terms and distinguishes reserved and confirmed tickets", () => {
  const page = renderToStaticMarkup(createElement(OrderReceipt, {
    order: readyOrder,
    tickets: [
      { id: "a", orderId: "order", eventId: "paid", eventTitle: "Oficina paga", participantName: "Maria", memberId: null, status: "reserved", confirmationCode: "A1", checkedInAt: null },
      { id: "b", orderId: "order", eventId: "free", eventTitle: "Oficina gratuita", participantName: "Maria", memberId: null, status: "confirmed", confirmationCode: "B1", checkedInAt: null },
    ],
  }));
  assert.match(page, /RET-123/);
  assert.match(page, /Retirada no sábado/);
  assert.match(page, /Aguardando confirmação/);
  assert.match(page, /Ingresso confirmado/);
});
