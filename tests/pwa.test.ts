import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import sharp from "sharp";
import manifest from "../src/app/manifest";

const origin="https://www.cbatos29.com.br";
function worker(){
  const listeners=new Map<string,(event:unknown)=>void>();
  const stores=new Map<string,Map<string,Response>>();
  let online=true,claimed=false,skipped=false;
  const calls:unknown[]=[];
  const fetcher=async(request:Request|{url:string})=>{
    calls.push(request);
    if(!online)throw new TypeError("offline");
    return new Response(request.url.endsWith("/offline.html")?"<h1>Vamos nos reconectar?</h1>":request.url.includes("/portal")?"PRIVATE ACCOUNT DATA":"public asset");
  };
  class SiteRequest extends Request {constructor(url:string,init?:RequestInit){super(new URL(url,origin),init);}}
  const cacheApi={
    keys:async()=>[...stores.keys()],
    delete:async(name:string)=>stores.delete(name),
    open:async(name:string)=>{
      if(!stores.has(name))stores.set(name,new Map());
      const entries=stores.get(name)!;
      return {
        addAll:async(requests:Request[])=>{for(const request of requests)entries.set(request.url,await fetcher(request));},
        match:async(request:string|{url:string})=>entries.get(typeof request==="string"?new URL(request,origin).href:request.url)?.clone(),
      };
    },
  };
  vm.runInNewContext(readFileSync("public/sw.js","utf8"),{
    self:{location:{origin},addEventListener:(name:string,callback:(event:unknown)=>void)=>listeners.set(name,callback),skipWaiting:async()=>{skipped=true;},clients:{claim:async()=>{claimed=true;}}},
    caches:cacheApi,fetch:fetcher,URL,Request:SiteRequest,Response,
  });
  async function lifecycle(name:string){let pending:Promise<unknown>|undefined;listeners.get(name)!({waitUntil:(promise:Promise<unknown>)=>{pending=promise;}});await pending;}
  async function request(path:string,options:{method?:string;mode?:string;headers?:Record<string,string>}={}){
    const input={url:new URL(path,origin).href,method:options.method??"GET",mode:options.mode??"navigate",headers:new Headers(options.headers)};
    let response:Promise<Response>|undefined;
    listeners.get("fetch")!({request:input,respondWith:(promise:Promise<Response>)=>{response=promise;}});
    return {response:response?await response:undefined,input};
  }
  return {stores,calls,lifecycle,request,setOffline:()=>{online=false;},get claimed(){return claimed;},get skipped(){return skipped;}};
}

test("manifest starts in the protected portal and has correctly sized opaque icons, including maskable",async()=>{
 const data=manifest();assert.equal(data.start_url,"/portal");assert.equal(data.scope,"/");assert.equal(data.display,"standalone");assert.equal(data.id,"/");
 assert.ok(data.icons?.some(icon=>icon.purpose==="maskable"));
 for(const icon of data.icons??[]){const metadata=await sharp("public"+icon.src).metadata();const size=Number(icon.sizes?.split("x")[0]);assert.equal(metadata.width,size);assert.equal(metadata.height,size);assert.equal(metadata.format,"png");assert.equal(metadata.hasAlpha,false);}
});
test("worker precaches only generic public files and cleans only its own obsolete caches",async()=>{
 const w=worker();w.stores.set("atos29-pwa-v0",new Map());w.stores.set("unrelated-cache",new Map());
 await w.lifecycle("install");assert.equal(w.skipped,true);
 const entries=w.stores.get("atos29-pwa-v1")!;assert.equal(entries.size,5);
 assert.deepEqual([...entries.keys()].map(url=>new URL(url).pathname).sort(),["/offline.html","/pwa/icon-192.png","/pwa/icon-512.png","/pwa/icon-maskable-512.png","/pwa/offline.js"].sort());
 await w.lifecycle("activate");assert.equal(w.claimed,true);assert.equal(w.stores.has("atos29-pwa-v0"),false);assert.equal(w.stores.has("unrelated-cache"),true);
});
test("private navigations always go to the network and offline fallback never retains account data",async()=>{
 const w=worker();await w.lifecycle("install");
 const online=await w.request("/portal/conta?tab=family");assert.equal(await online.response!.text(),"PRIVATE ACCOUNT DATA");assert.equal(w.calls.at(-1),online.input);
 assert.equal(w.stores.get("atos29-pwa-v1")!.size,5);
 w.setOffline();const offline=await w.request("/portal/membros");const html=await offline.response!.text();assert.match(html,/Vamos nos reconectar/);assert.doesNotMatch(html,/PRIVATE ACCOUNT DATA/);assert.equal(w.stores.get("atos29-pwa-v1")!.size,5);
 const icon=await w.request("/pwa/icon-192.png",{mode:"no-cors"});assert.equal(icon.response!.status,200);
});
test("APIs, OAuth, writes, RSC, server actions and external URLs are not intercepted",async()=>{
 const w=worker();await w.lifecycle("install");w.setOffline();
 for(const [path,options] of [
  ["/api/community",{}],["/api/commerce",{}],["/auth/google/callback?code=secret",{}],["/logout",{}],
  ["/portal",{method:"POST"}],["/portal",{headers:{RSC:"1"}}],["/portal",{headers:{"Next-Action":"action"}}],
  ["/_next/static/app.js",{}],["https://accounts.google.com",{}],
 ] as const){assert.equal((await w.request(path,options)).response,undefined,path);}
});
