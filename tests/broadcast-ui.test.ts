import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import BroadcastManagementClient from "../src/components/activities/BroadcastManagementClient";

test("transmission dashboard exposes only broadcast fields and an escaped safe preview",()=>{
  const html=renderToStaticMarkup(createElement(BroadcastManagementClient,{initialData:{revision:1,updatedAt:null,settings:{watchTitle:"Culto",watchDescription:"Mensagem",watchUrl:'<iframe src="https://www.youtube.com/embed/abcdefghijk" onload="alert(1)"></iframe>',watchArchive:""}}}));
  for(const field of ["broadcast-title","broadcast-description","broadcast-url","broadcast-archive"]) assert.ok(html.includes(`id="${field}"`));
  assert.ok(!html.includes('id="landing-pixKey"'));
  assert.ok(html.includes('src="https://www.youtube-nocookie.com/embed/abcdefghijk"'));
  assert.ok(!html.includes('onload="alert(1)"'));
  assert.ok(html.includes("Salvar e publicar"));
});
