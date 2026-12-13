import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
import { landingDefaults } from "../src/lib/landing/defaults";

// Next loads imported photos through its asset pipeline; Node SSR needs an asset stub.
const requireAsset = createRequire(import.meta.url);
requireAsset.extensions[".jpg"] = (module) => { module.exports = { src: "/photo.jpg", width: 1200, height: 800 }; };
const { default: LandingManagementClient } = requireAsset("../src/components/landing/LandingManagementClient") as typeof import("../src/components/landing/LandingManagementClient");

function render(settings = landingDefaults) {
  return renderToStaticMarkup(createElement(LandingManagementClient, {
    initialData: { settings, revision: 1, updatedAt: null },
  }));
}

test("admin editor offers a separate preview and explicit publication with no initial pending edits", () => {
  const markup = render();
  assert.match(markup, /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Salvar e publicar<\/button>/);
  assert.match(markup, /<button[^>]*type="button"[^>]*>Ver prévia<\/button>/);
  assert.match(markup, /O formulário corresponde à versão publicada/);
  assert.match(markup, /A foto será publicada somente ao salvar/);
  for(const key of ["imageId","aboutImageId","historyImageId","loginBackgroundId","loginPanelId"]) assert.match(markup,new RegExp(`id="landing-${key}-upload"`));
  for(const key of ["imagePreset","aboutImagePreset","historyImagePreset","loginBackgroundPreset","loginPanelPreset"]) assert.match(markup,new RegExp(`name="${key}"`));
  assert.match(markup,/até 10 MB/);
  assert.doesNotMatch(markup,/id="landing-watchUrl"/);
  assert.match(markup,/id="landing-broadcastGroupId"/);
  assert.match(markup,/href="\/portal\/administracao\/transmissao"/);
});

test("login renders the configured background in the current centered form layout",()=>{
  const {default:AuthShell}=requireAsset("../src/components/auth/AuthShell") as typeof import("../src/components/auth/AuthShell");
  const markup=renderToStaticMarkup(AuthShell({currentSession:null,glass:true,children:createElement("p",null,"Formulário"),loginAppearance:{...landingDefaults,loginBackgroundId:"11111111-1111-4111-8111-111111111111",loginPanelId:"22222222-2222-4222-8222-222222222222",loginPanelAlt:"Foto lateral própria"}}));
  assert.match(markup,/srcSet="[^" ]*url=%2Fapi%2Flanding%2Fimage%2F11111111-1111-4111-8111-111111111111/);
  assert.match(markup,/Formulário/);
});

test("editor labels published values and keeps optional address and Pix fields optional", () => {
  const markup = render({ ...landingDefaults, siteName: '<script>alert("x")</script>', address: "", pixKey: "" });
  assert.doesNotMatch(markup, /<script>alert/);
  assert.match(markup, /&lt;script&gt;/);
  assert.match(markup, /for="landing-siteName"/);
  assert.match(markup, /<input[^>]*id="landing-siteName"[^>]*required=""/);
  assert.doesNotMatch(markup, /<input[^>]*id="landing-address"[^>]*required=""/);
  assert.doesNotMatch(markup, /<input[^>]*id="landing-pixKey"[^>]*required=""/);
  assert.match(markup, /accept="image\/jpeg,image\/png,image\/webp"/);
});
