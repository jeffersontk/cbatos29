import assert from "node:assert/strict";
import test from "node:test";
import { filterOnboardingOptions } from "../src/lib/community/onboarding";

test("onboarding search finds names, neighborhoods and leaders regardless of accents", () => {
  const cells = [{id:"1",name:"Esperança",neighborhood:"São José",leaders:"Cláudia"},{id:"2",name:"Vida",neighborhood:"Centro",leaders:"Pedro"}];
  assert.deepEqual(filterOnboardingOptions(cells,"  sao jose  ").map(row=>row.id),["1"]);
  assert.deepEqual(filterOnboardingOptions(cells,"CLAUDIA").map(row=>row.id),["1"]);
  assert.equal(filterOnboardingOptions(cells,"inexistente").length,0);
  assert.equal(filterOnboardingOptions(cells,"").length,2);
  assert.equal(filterOnboardingOptions([{id:"3",name:"Recepção"}],"recepcao").length,1);
  assert.equal(cells.length,2);
});
