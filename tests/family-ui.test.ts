import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import MemberFamilyCard from '../src/components/member/MemberFamilyCard';
import FamilyDependentForm from '../src/components/member/FamilyDependentForm';
import FamilyLinksList from '../src/components/member/FamilyLinksList';
import FamilyLinkPicker from '../src/components/member/FamilyLinkPicker';
import type {CommunityFamilyLink} from '../src/lib/community/family-links';
const save=async()=>true;
test('family entry offers existing-member linking and phone-free dependents',()=>{
 const html=renderToStaticMarkup(createElement(MemberFamilyCard,{family:[],memberId:'p',busy:false,saving:false,save,remove:save}));
 assert.doesNotMatch(html,/name="phone"|type="tel"/);
 assert.match(html,/Vincular cadastro existente/);
 assert.match(html,/Adicionar familiar/);
});
test('child dependent form has only name, relationship and optional birthday without contact requirement',()=>{
 const html=renderToStaticMarkup(createElement(FamilyDependentForm,{memberId:'p',busy:false,saving:false,save,onClose:()=>{}}));
 assert.doesNotMatch(html,/name="phone"|name="email"|type="tel"/);
 assert.match(html,/<input(?=[^>]*name="name")(?=[^>]*required)[^>]*>/);assert.match(html,/<input(?=[^>]*name="relationship")(?=[^>]*required)[^>]*>/);
 assert.match(html,/Aniversário \(opcional\)/);
 assert.doesNotMatch(html.match(/<input[^>]*name="birthday"[^>]*>/)![0],/required/);
});
const pending:CommunityFamilyLink={id:'l',memberId:'parent',memberName:'Maria',relativeId:'child',relativeName:'Ana',relationship:'Filho(a)',status:'pending',createdAt:'2026-12-12T12:00:00Z'};
test('only recipient view offers accept/refuse and administration cannot respond for them',()=>{
 const incoming=renderToStaticMarkup(createElement(FamilyLinksList,{links:[pending],memberId:'child',busy:false,run:save}));
 assert.match(incoming,/Aceitar vínculo de Maria|Recusar vínculo de Maria/);
 const outgoing=renderToStaticMarkup(createElement(FamilyLinksList,{links:[pending],memberId:'parent',busy:false,run:save}));
 assert.match(outgoing,/Aguardando confirmação/);assert.doesNotMatch(outgoing,/Aceitar vínculo|Recusar vínculo/);
 const admin=renderToStaticMarkup(createElement(FamilyLinksList,{links:[pending],memberId:'child',busy:false,run:save,canRespond:false}));
 assert.doesNotMatch(admin,/Aceitar vínculo|Recusar vínculo/);
});
test('confirmed family labels are reciprocal and removing is never labelled deleting an account',()=>{
 const html=renderToStaticMarkup(createElement(FamilyLinksList,{links:[{...pending,status:'accepted'}],memberId:'child',busy:false,run:save}));
 assert.match(html,/Maria|Pai\/mãe|Vínculo confirmado|Desvincular/);
 assert.doesNotMatch(html,/Excluir cadastro|Na célula/);
});
test('existing account search starts empty, asks minimum name and explains consent',()=>{
 const html=renderToStaticMarkup(createElement(FamilyLinkPicker,{memberId:'p',busy:false,onRequest:save,onClose:()=>{}}));
 assert.match(html,/Nome da pessoa|3 caracteres|confirmar a solicitação/);
 assert.doesNotMatch(html,/name="phone"|name="email"/);
 assert.match(html,/<button[^>]*disabled=""[^>]*>[\s\S]*Buscar pessoa/);
});
