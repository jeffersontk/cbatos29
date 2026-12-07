import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SearchableMemberSelect,{filterMemberOptions} from "../src/components/activities/SearchableMemberSelect";
import MinistryRoleSelect from "../src/components/activities/MinistryRoleSelect";
const options=[{id:"1",name:"João da Silva"},{id:"2",name:"Ana Rocha"},{id:"3",name:"Ana Silva"}];
test("member search ignores accents, case and word order while preserving record ids",()=>{
  assert.deepEqual(filterMemberOptions(options,"SILVA joao").map(item=>item.id),["1"]);
  assert.deepEqual(filterMemberOptions(options,"ana").map(item=>item.id),["2","3"]);
  assert.deepEqual(filterMemberOptions(options,"inexistente"),[]);
  const html=renderToStaticMarkup(createElement(SearchableMemberSelect,{options,value:"1",onChange:()=>{}}));
  assert.match(html,/role="combobox"/);assert.match(html,/name="memberId" value="1"/);assert.match(html,/value="João da Silva"/);
});
test("inline function creation option belongs only to callers with permission",()=>{
  const props={roles:["Operador"],initialValue:"Operador"};
  const readonly=renderToStaticMarkup(createElement(MinistryRoleSelect,props));
  assert.doesNotMatch(readonly,/Criar nova função/);
  const editable=renderToStaticMarkup(createElement(MinistryRoleSelect,{...props,createRole:async()=>"Fotógrafo"}));
  assert.match(editable,/Criar nova função/);
});
