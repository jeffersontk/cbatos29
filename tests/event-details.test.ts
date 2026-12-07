import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import EventDetailsDialog, { EventDetailsContent } from '../src/components/commerce/EventDetailsDialog';
import { Dialog } from '../src/components/ui/dialog';
const event={title:'Encontro de famílias',description:'Primeiro parágrafo.\nSegundo parágrafo.',location:'Salão principal',startAt:'2026-12-06T22:00:00Z',endAt:'2026-12-07T00:00:00Z',admission:'paid_members',priceCents:2500,available:4,imageUrl:'/demo/community.jpg'};
test('card oferece abertura acessível dos detalhes do evento',()=>{
  const html=renderToStaticMarkup(createElement(EventDetailsDialog,{event}));
  assert.match(html,/Ver detalhes do evento Encontro de famílias/);
  assert.match(html,/aria-haspopup="dialog"/);
});
test('detalhes exibem descrição completa, foto, período, local, preço e restrições',()=>{
  const html=renderToStaticMarkup(createElement(Dialog,null,createElement(EventDetailsContent,{event})));
  for(const text of ['Primeiro parágrafo.','Segundo parágrafo.','Salão principal','Início','Término','25,00','Exclusivo para membros','4 vaga(s)','alt="Encontro de famílias"','community.jpg']) assert.ok(html.includes(text),text);
});
