import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { youtubeEmbed, youtubeArchive } from "../landing/youtube";
import { landingDefaults } from "../landing/defaults";
import type { BroadcastDocument, LandingDocument, LandingSettings } from "../landing/types";
import { resolveSession } from "./auth";
import { one, run, transaction } from "./db";
import { boolean, choice, CommunityError, field, object, requireAccess, valid } from "./validation";

export const MAX_LANDING_IMAGE_BYTES = 10 * 1024 * 1024;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requireLandingAdmin(token?: string | null) {
  const session = resolveSession(token);
  if (!session) throw new CommunityError("Entre para continuar.", 401);
  requireAccess(session.roles.includes("admin"));
  requireAccess(session.memberId);
  return session;
}

export function getLandingDocument(): LandingDocument {
  const row = one<{settings:string;revision:number;updatedAt:string}>("SELECT settings,revision,updatedAt FROM landing_settings WHERE id=1");
  if (row) return {settings:{...landingDefaults,...JSON.parse(row.settings)},revision:row.revision,updatedAt:row.updatedAt};
  return {settings:{...landingDefaults,
    pixKey:process.env.DONATION_PIX_KEY || landingDefaults.pixKey,
    pixBeneficiary:process.env.DONATION_PIX_BENEFICIARY || landingDefaults.pixBeneficiary,
  },revision:0,updatedAt:null};
}

function settingsFrom(input:unknown):LandingSettings {
  const raw:Record<string,unknown>={...landingDefaults,...object(input)};
  const text=(key:string,max:number,required=true)=>field(raw[key],key,required,max);
  const primaryColor=text("primaryColor",7);
  valid(/^#[0-9a-f]{6}$/i.test(primaryColor),"Informe uma cor hexadecimal com seis dígitos.");
  const channels=[1,3,5].map(index=>parseInt(primaryColor.slice(index,index+2),16)/255)
    .map(value=>value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4);
  const luminance=channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  valid(1.05/(luminance+0.05)>=4.5,"Escolha uma cor com contraste mínimo de 4,5 contra branco.");
  for(const key of ["imageId","aboutImageId","historyImageId","loginBackgroundId","loginPanelId"]) {
    valid(raw[key]===null || (typeof raw[key]==="string" && uuid.test(raw[key])),"Imagem inválida.");
    if(raw[key]) valid(one("SELECT id FROM landing_images WHERE id=?",raw[key] as string),"Imagem indisponível.");
  }
  const watchUrl=text("watchUrl",2000,false);
  valid(!watchUrl || youtubeEmbed(watchUrl),"Informe um link ou iframe válido do YouTube.");
  const watchArchive=text("watchArchive",12000,false);
  const archive=youtubeArchive(watchArchive);
  valid(archive.length<=12 && archive.every(item=>item.embed && item.title && item.title.length<=180),"Informe até 12 cultos, um por linha: título | link do YouTube.");
  valid(raw.broadcastGroupId===null || (typeof raw.broadcastGroupId==="string" && one("SELECT g.id FROM ministry_groups g JOIN act_ministries m ON m.id=g.ministryId WHERE g.id=? AND g.archived=0 AND m.archived=0",raw.broadcastGroupId)),"Selecione um subgrupo ativo para a transmissão.");
  return {
    broadcastGroupId:raw.broadcastGroupId as string|null,
    heroTitle:text("heroTitle",180),heroDescription:text("heroDescription",600),watchTitle:text("watchTitle",180),watchDescription:text("watchDescription",2000,false),watchUrl,watchArchive,
    siteName:text("siteName",80),siteSubtitle:text("siteSubtitle",120,false),aboutLabel:text("aboutLabel",80),
    aboutTitle:text("aboutTitle",180),aboutText:text("aboutText",6000),address:text("address",300,false),
    serviceTimes:text("serviceTimes",500,false),imagePreset:choice(raw.imagePreset,["worship","building","community"],"foto"),
    imageId:raw.imageId as string|null,imageAlt:text("imageAlt",250),primaryColor,
    aboutImagePreset:choice(raw.aboutImagePreset,["worship","building","community"],"foto do Sobre"),aboutImageId:raw.aboutImageId as string|null,aboutImageAlt:text("aboutImageAlt",250),
    historyImagePreset:choice(raw.historyImagePreset,["worship","building","community"],"foto da história"),historyImageId:raw.historyImageId as string|null,historyImageAlt:text("historyImageAlt",250),
    loginBackgroundPreset:choice(raw.loginBackgroundPreset,["worship","building","community"],"fundo do login"),loginBackgroundId:raw.loginBackgroundId as string|null,loginBackgroundAlt:text("loginBackgroundAlt",250),
    loginPanelPreset:choice(raw.loginPanelPreset,["worship","building","community"],"painel do login"),loginPanelId:raw.loginPanelId as string|null,loginPanelAlt:text("loginPanelAlt",250),
    donationEnabled:boolean(raw.donationEnabled),donationTitle:text("donationTitle",180),
    donationDescription:text("donationDescription",2000,false),pixKey:text("pixKey",250,false),
    pixBeneficiary:text("pixBeneficiary",180,false),footerText:text("footerText",250,false),
  };
}

export function saveLanding(token:string,input:unknown):LandingDocument {
  return transaction(()=>{
    const admin=requireLandingAdmin(token);
    const raw=object(input);
    valid(typeof raw.revision==="number" && Number.isSafeInteger(raw.revision) && raw.revision>=0,"Revisão inválida.");
    const current=getLandingDocument();
    if(raw.revision!==current.revision) throw new CommunityError("A página foi atualizada por outra pessoa. Recarregue antes de salvar.",409);
    const settings=settingsFrom(raw.settings);
    const revision=current.revision+1,updatedAt=new Date().toISOString();
    run(`INSERT INTO landing_settings(id,settings,revision,updatedAt,updatedBy) VALUES(1,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET settings=excluded.settings,revision=excluded.revision,updatedAt=excluded.updatedAt,updatedBy=excluded.updatedBy`,
      JSON.stringify(settings),revision,updatedAt,admin.memberId!);
    return {settings,revision,updatedAt};
  });
}

export function requireBroadcastAccess(token?:string|null) {
  const session=resolveSession(token);
  if(!session) throw new CommunityError("Entre para continuar.",401);
  requireAccess(session.memberId && (session.roles.includes("admin") || session.canManageBroadcast));
  return session;
}

export function getBroadcastDocument(token?:string|null):BroadcastDocument {
  requireBroadcastAccess(token);
  const {settings,revision,updatedAt}=getLandingDocument();
  return {settings:{watchTitle:settings.watchTitle,watchDescription:settings.watchDescription,watchUrl:settings.watchUrl,watchArchive:settings.watchArchive},revision,updatedAt};
}

export function saveBroadcast(token:string,input:unknown):BroadcastDocument {
  return transaction(()=>{
    const actor=requireBroadcastAccess(token);
    const raw=object(input),patch=object(raw.settings);
    valid(Object.keys(raw).every(key=>key==="revision"||key==="settings"),"Envie somente a revisão e os campos da transmissão.");
    valid(Object.keys(patch).length===4 && Object.keys(patch).every(key=>["watchTitle","watchDescription","watchUrl","watchArchive"].includes(key)),"Edite somente os campos da transmissão.");
    valid(typeof raw.revision==="number" && Number.isSafeInteger(raw.revision) && raw.revision>=0,"Revisão inválida.");
    const current=getLandingDocument();
    if(raw.revision!==current.revision) throw new CommunityError("O site foi atualizado. Recarregue a versão publicada antes de salvar.",409);
    const settings=settingsFrom({...current.settings,...patch});
    const revision=current.revision+1,updatedAt=new Date().toISOString();
    run(`INSERT INTO landing_settings(id,settings,revision,updatedAt,updatedBy) VALUES(1,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET settings=excluded.settings,revision=excluded.revision,updatedAt=excluded.updatedAt,updatedBy=excluded.updatedBy`,JSON.stringify(settings),revision,updatedAt,actor.memberId!);
    return getBroadcastDocument(token);
  });
}

export async function uploadLandingImage(token:string,bytes:Uint8Array,mime:string) {
  requireLandingAdmin(token);
  valid(bytes.byteLength>0,"Selecione uma imagem.");
  if(bytes.byteLength>MAX_LANDING_IMAGE_BYTES) throw new CommunityError("A imagem deve ter até 10 MB.",413);
  valid(["image/jpeg","image/png","image/webp"].includes(mime),"Use uma imagem JPEG, PNG ou WebP.");
  let encoded:Buffer;
  try {
    const image=sharp(bytes,{limitInputPixels:40_000_000,animated:false,failOn:"warning"});
    const metadata=await image.metadata();
    const formats:Record<string,string>={jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
    valid(formats[metadata.format || ""]===mime && (metadata.pages || 1)===1,"Formato de imagem inválido.");
    encoded=await image.rotate().resize({width:4096,height:4096,fit:"inside",withoutEnlargement:true}).webp({quality:85}).toBuffer();
  } catch {
    throw new CommunityError("Não foi possível ler a imagem. Use um arquivo JPEG, PNG ou WebP válido.");
  }
  return transaction(()=>{
    requireLandingAdmin(token);
    const imageId=randomUUID();
    run("INSERT INTO landing_images(id,mime,bytes,createdAt) VALUES(?,?,?,?)",imageId,"image/webp",encoded,new Date().toISOString());
    return {imageId,imageUrl:`/api/landing/image/${imageId}`};
  });
}

export function getLandingImage(id:string,token?:string|null) {
  if(!uuid.test(id)) throw new CommunityError("Imagem não encontrada.",404);
  return transaction(()=>{
    const settings=getLandingDocument().settings;
    const published=[settings.imageId,settings.aboutImageId,settings.historyImageId,settings.loginBackgroundId,settings.loginPanelId].includes(id);
    if(!published && !resolveSession(token)?.roles.includes("admin")) throw new CommunityError("Imagem não encontrada.",404);
    const row=one<{mime:string;bytes:Uint8Array}>("SELECT mime,bytes FROM landing_images WHERE id=?",id);
    if(!row) throw new CommunityError("Imagem não encontrada.",404);
    return {...row, published};
  },"read");
}
