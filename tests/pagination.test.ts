import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { paginate } from "../src/lib/pagination";
import PaginatedList from "../src/components/common/PaginatedList";

test("pagination preserves all records across pages and clamps invalid or removed pages",()=>{
  const items=Array.from({length:402},(_,i)=>i+1);
  assert.deepEqual(paginate(items,2,10).items,[11,12,13,14,15,16,17,18,19,20]);
  const last=paginate(items,999,10);
  assert.equal(last.page,41);assert.deepEqual(last.items,[401,402]);
  assert.equal(last.start,401);assert.equal(last.end,402);
  assert.equal(paginate(items,-1,25).page,1);
  assert.equal(paginate([],9,10).start,0);
  assert.equal(paginate([],9,10).page,1);
  assert.equal(paginate(items,NaN,NaN).items.length,10);
  assert.deepEqual(Array.from({length:41},(_,i)=>paginate(items,i+1,10).items).flat(),items);
});
test("list renders only the visible slice and labels navigation independently",()=>{
  const items=Array.from({length:20},(_,i)=>({id:String(i+1),name:`Person ${String(i+1).padStart(3,"0")}`}));
  // eslint-disable-next-line react/no-children-prop -- This component requires a typed render function, rather than a ReactNode child.
  const html=renderToStaticMarkup(createElement(PaginatedList<{id:string;name:string}>,{items,label:"Pessoas",children:page=>createElement("ul",null,...page.map(item=>createElement("li",{key:item.id},item.name)))}));
  assert.ok(html.includes("Person 010"));assert.ok(!html.includes("Person 011"));
  assert.match(html,/1–10 de 20/);assert.match(html,/Página 1 de 2/);
  assert.equal((html.match(/Próxima página de Pessoas/g)||[]).length,1);
  assert.equal((html.match(/<nav /g)||[]).length,1);
  assert.doesNotMatch(html,/paginação superior/);
});
