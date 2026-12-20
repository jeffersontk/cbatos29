import assert from "node:assert/strict";
import { afterEach,beforeEach,test } from "node:test";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { landingDefaults } from "../src/lib/landing/defaults";
import { createSession,revokeSession } from "../src/lib/server/auth";
import { closeDatabase,database,one,run } from "../src/lib/server/db";
import { getLandingDocument,getLandingImage,MAX_LANDING_IMAGE_BYTES,saveLanding,uploadLandingImage } from "../src/lib/server/landing";
let original:string|undefined,token:string;
beforeEach(()=>{
  closeDatabase();original=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
  run("INSERT INTO members(id,name,email,roles,approved) VALUES('admin','Admin','admin@example.test','[\"admin\"]',1)");
  token=createSession("admin");
});
afterEach(()=>{closeDatabase();if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;});
const input=()=>({settings:{...landingDefaults},revision:0});
test("migration nine preserves landing tables and default document starts at revision zero",()=>{
  assert.equal(database().prepare("PRAGMA user_version").get()?.user_version,20);
  assert.equal(getLandingDocument().revision,0);
  assert.equal(getLandingDocument().updatedAt,null);
});
test("only current approved active administrators can save",()=>{
  assert.throws(()=>saveLanding("bad",input()),{status:401});
  run("UPDATE members SET roles='[\"member_common\"]' WHERE id='admin'");
  assert.throws(()=>saveLanding(token,input()),{status:403});
  run("UPDATE members SET roles='[\"admin\"]',approved=0 WHERE id='admin'");
  assert.throws(()=>saveLanding(token,input()),{status:403});
  run("UPDATE members SET approved=1,archived=1 WHERE id='admin'");
  assert.throws(()=>saveLanding(token,input()),{status:401});
});
test("save publishes all settings atomically and stale writers receive conflict",()=>{
  const data=saveLanding(token,input());assert.equal(data.revision,1);assert.ok(data.updatedAt);
  assert.deepEqual(getLandingDocument(),data);
  assert.throws(()=>saveLanding(token,input()),{status:409});
  assert.equal(getLandingDocument().revision,1);
});
test("validates fields, real booleans, safe image identifiers and accessible colors",()=>{
  for(const settings of [
    {...landingDefaults,siteName:""},{...landingDefaults,aboutText:"a".repeat(6001)},
    {...landingDefaults,donationEnabled:"true"},{...landingDefaults,primaryColor:"#ffffff"},
    {...landingDefaults,primaryColor:"red"},{...landingDefaults,imageId:"https://external.test/image"},
    {...landingDefaults,imageId:"a19f0e61-4142-4001-a8d7-d78b62a7a9e2"},
    {...landingDefaults,imagePreset:"external"},
  ]) assert.throws(()=>saveLanding(token,{settings,revision:0}),{status:400});
  assert.equal(getLandingDocument().revision,0);
});
test("environment Pix fallback only applies before persisted configuration",()=>{
  const oldKey=process.env.DONATION_PIX_KEY,oldName=process.env.DONATION_PIX_BENEFICIARY;
  try {
    process.env.DONATION_PIX_KEY="env-key";process.env.DONATION_PIX_BENEFICIARY="Env name";
    assert.equal(getLandingDocument().settings.pixKey,"env-key");
    saveLanding(token,input());assert.equal(getLandingDocument().settings.pixKey,landingDefaults.pixKey);
  } finally {
    if(oldKey===undefined)delete process.env.DONATION_PIX_KEY;else process.env.DONATION_PIX_KEY=oldKey;
    if(oldName===undefined)delete process.env.DONATION_PIX_BENEFICIARY;else process.env.DONATION_PIX_BENEFICIARY=oldName;
  }
});

test("legacy landing documents receive new presentation defaults and YouTube configuration is validated",()=>{
  const legacy={...landingDefaults} as Partial<typeof landingDefaults>;
  delete legacy.heroTitle;delete legacy.watchUrl;delete legacy.watchArchive;
  run("INSERT INTO landing_settings(id,settings,revision,updatedAt,updatedBy) VALUES(1,?,1,?,'admin')",JSON.stringify(legacy),new Date().toISOString());
  assert.equal(getLandingDocument().settings.heroTitle,landingDefaults.heroTitle);
  assert.equal(getLandingDocument().settings.watchArchive,"");
  assert.throws(()=>saveLanding(token,{revision:1,settings:{...landingDefaults,watchUrl:"https://evil.test/embed/video"}}),{status:400});
  assert.throws(()=>saveLanding(token,{revision:1,settings:{...landingDefaults,watchArchive:"Culto | javascript:alert(1)"}}),{status:400});
  const settings={...landingDefaults,watchUrl:'<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>',watchArchive:"Domingo | https://youtu.be/abcdefghijk"};
  assert.equal(saveLanding(token,{revision:1,settings}).settings.watchArchive,settings.watchArchive);
});
test("uploads are normalized WebP drafts and only published image remains public",async()=>{
  const bytes=await sharp({create:{width:4300,height:20,channels:3,background:"red"}}).png().toBuffer();
  const upload=await uploadLandingImage(token,bytes,"image/png");
  assert.equal(getLandingDocument().revision,0);
  assert.throws(()=>getLandingImage(upload.imageId),{status:404});
  const draft=getLandingImage(upload.imageId,token);
  assert.equal(draft.published,false);
  const metadata=await sharp(draft.bytes).metadata();
  assert.equal(metadata.format,"webp");assert.equal(metadata.width,4096);assert.equal(metadata.exif,undefined);
  saveLanding(token,{settings:{...landingDefaults,imageId:upload.imageId},revision:0});
  assert.equal(getLandingImage(upload.imageId).mime,"image/webp");
  assert.equal(getLandingImage(upload.imageId).published,true);
  saveLanding(token,{settings:landingDefaults,revision:1});
  assert.throws(()=>getLandingImage(upload.imageId),{status:404});
  revokeSession(token);assert.throws(()=>getLandingImage(upload.imageId,token),{status:404});
});

test("each image slot publishes independently and removing one preserves images still used elsewhere",async()=>{
  const bytes=await sharp({create:{width:2,height:2,channels:3,background:"blue"}}).png().toBuffer();
  const hero=await uploadLandingImage(token,bytes,"image/png");
  const about=await uploadLandingImage(token,bytes,"image/png");
  const history=await uploadLandingImage(token,bytes,"image/png");
  const loginBackground=await uploadLandingImage(token,bytes,"image/png");
  const loginPanel=await uploadLandingImage(token,bytes,"image/png");
  const settings={...landingDefaults,imageId:hero.imageId,aboutImageId:about.imageId,historyImageId:history.imageId,loginBackgroundId:loginBackground.imageId,loginPanelId:loginPanel.imageId};
  const first=saveLanding(token,{revision:0,settings});
  assert.equal(first.settings.aboutImageId,about.imageId);
  assert.equal(first.settings.historyImageId,history.imageId);
  for(const id of [hero.imageId,about.imageId,history.imageId,loginBackground.imageId,loginPanel.imageId]) assert.equal(getLandingImage(id).mime,"image/webp");
  saveLanding(token,{revision:1,settings:{...settings,imageId:null}});
  assert.throws(()=>getLandingImage(hero.imageId),{status:404});
  assert.equal(getLandingImage(about.imageId).mime,"image/webp");
  assert.equal(getLandingImage(history.imageId).mime,"image/webp");
  assert.equal(getLandingImage(loginBackground.imageId).mime,"image/webp");
  assert.equal(getLandingImage(loginPanel.imageId).mime,"image/webp");
  assert.throws(()=>saveLanding(token,{revision:2,settings:{...settings,aboutImageId:"https://evil.test/photo"}}),{status:400});
});

test("valid photos above the former 5 MiB limit are accepted up to 10 MiB",async()=>{
  assert.equal(MAX_LANDING_IMAGE_BYTES,10*1024*1024);
  const png=await sharp(randomBytes(1600*1300*3),{raw:{width:1600,height:1300,channels:3}}).png().toBuffer();
  assert.ok(png.byteLength>5*1024*1024 && png.byteLength<MAX_LANDING_IMAGE_BYTES);
  const image=await uploadLandingImage(token,png,"image/png");
  assert.equal(getLandingImage(image.imageId,token).mime,"image/webp");
});
test("rejects malformed, mismatched, oversized and forbidden image uploads",async()=>{
  const png=await sharp({create:{width:1,height:1,channels:3,background:"blue"}}).png().toBuffer();
  await assert.rejects(uploadLandingImage(token,png,"image/jpeg"),{status:400});
  await assert.rejects(uploadLandingImage(token,new Uint8Array([1,2,3]),"image/png"),{status:400});
  await assert.rejects(uploadLandingImage(token,png,"image/svg+xml"),{status:400});
  await assert.rejects(uploadLandingImage(token,new Uint8Array(MAX_LANDING_IMAGE_BYTES+1),"image/png"),{status:413});
  assert.equal(one<{count:number}>("SELECT COUNT(*) count FROM landing_images")?.count,0);
});
test("asynchronous image processing rechecks session before writing",async()=>{
  const png=await sharp({create:{width:10,height:10,channels:3,background:"blue"}}).png().toBuffer();
  const pending=uploadLandingImage(token,png,"image/png");revokeSession(token);
  await assert.rejects(pending,{status:401});
  assert.equal(one<{count:number}>("SELECT COUNT(*) count FROM landing_images")?.count,0);
});
