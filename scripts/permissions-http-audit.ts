import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtempSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createServer} from "node:net";
import {randomBytes} from "node:crypto";
import {createHash} from "node:crypto";
import {canAccessDashboardPath,type AppUserRole} from "../src/lib/auth/session";

import {toPortalHref} from "../src/lib/portal/routes";

async function main(){
  assert.ok(existsSync(resolve('.next/BUILD_ID')),'Run npm run build before this isolated HTTP audit');
  const directory=mkdtempSync(join(tmpdir(),'atos29-permission-http-'));
  process.env.COMMUNITY_DB_PATH=join(directory,'audit.sqlite');
  Object.assign(process.env,{NODE_ENV:'development',MAIL_OUTBOX_DIR:join(directory,'mail'),ACTIVITY_MATERIALS_DIR:join(directory,'materials')});
  delete process.env.MAIL_WEBHOOK_URL;
  const auth=await import('../src/lib/server/auth');
  const db=await import('../src/lib/server/db');
  const roles:AppUserRole[]=['admin','ministries_general_leader','ministry_leader','ministry_subleader','cell_leader','cells_general_leader','network_coordinator','ebd_teacher','store_manager','member_common'];
  const scenarios:AppUserRole[][]=[...roles.map(role=>[role]),['cell_leader','ebd_teacher'],['cell_leader','ministry_leader'],['cell_leader','network_coordinator'],['ministry_subleader','store_manager'],['ebd_teacher','store_manager'],['network_coordinator','ministry_subleader'],['ministries_general_leader','cells_general_leader'],['member_common','cell_leader','ebd_teacher','ministry_subleader','store_manager'],roles];
  const accounts=scenarios.map((selected,index)=>{
    const account=auth.registerAccount({name:'Audit '+index,email:`audit-${index}@example.test`,phone:'21999990000',neighborhood:'Audit',password:randomBytes(24).toString('base64url')});
    db.run('UPDATE members SET roles=? WHERE id=?',JSON.stringify(selected),account.memberId!);
    return {id:account.memberId!,roles:selected,token:auth.createSession(account.memberId!)};
  });
  db.closeDatabase();
  const probe=createServer();await new Promise<void>(done=>probe.listen(0,'127.0.0.1',done));
  const port=(probe.address() as {port:number}).port;await new Promise<void>(done=>probe.close(()=>done()));
  const base=`http://127.0.0.1:${port}`;
  const child=spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NODE_ENV:'production',APP_BASE_URL:base},windowsHide:true,stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',chunk=>logs=(logs+chunk).slice(-4000));child.stderr.on('data',chunk=>logs=(logs+chunk).slice(-4000));
  const get=(path:string,token?:string)=>fetch(base+path,{redirect:'manual',headers:token?{Cookie:`cb_atos29_session=${token}`}:{}});
  let checks=0;
  const routes=['/dashboard','/dashboard/members','/dashboard/cells','/dashboard/ministries','/dashboard/ebd','/dashboard/events','/dashboard/calendar','/dashboard/store','/dashboard/entrepreneurs','/dashboard/landing','/dashboard/transmission','/dashboard/finance','/dashboard/communication'];
  try{
    let ready=false;
    for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error(logs);try{ready=(await get('/login')).status===200}catch{}if(ready)break;await new Promise(done=>setTimeout(done,200));}
    assert.ok(ready,logs);
    for(const account of accounts){
      const session=auth.activeMemberSession(account.id)!;
      for(const path of routes){
        const allowed=canAccessDashboardPath(session,path);const canonical=toPortalHref(path);
        const legacy=await get(path,account.token);assert.equal(legacy.status,307,`legacy:${account.roles}:${path}`);
        assert.equal(new URL(legacy.headers.get('location')!,base).pathname,allowed?canonical:'/portal');await legacy.text();checks++;
        const response=await get(canonical,account.token);assert.equal(response.status,path==='/dashboard'||allowed?200:307,`${account.roles}:${canonical}`);
        const html=await response.text();if(response.status===200){assert.equal((html.match(/<main\b/g)||[]).length,1,'one main landmark');assert.ok(!html.includes('Trocar de área'),'no area switch');}checks++;
      }
      for(const path of ['/api/community?view=member','/api/activities?view=member','/api/commerce?view=member']){const response=await get(path,account.token);assert.equal(response.status,200,`${account.roles}:${path}`);const result=await response.json();if(path.startsWith('/api/community'))assert.deepEqual(result.data.members.map((m:{id:string})=>m.id),[account.id]);checks++;}
      for(const path of ['/portal/eventos','/portal/ebd','/portal/agenda','/portal/ministerios','/portal/conta','/portal/pedidos','/portal/negocios','/portal/celulas','/portal/escalas']){const response=await get(path,account.token);assert.equal(response.status,200,path);await response.text();checks++;}
      for(const path of ['/api/landing','/api/broadcast']){const response=await get(path,account.token);assert.equal(response.status,account.roles.includes('admin')?200:403,`${account.roles}:${path}`);await response.text();checks++;}
    }
    for(const path of ['/api/community','/api/activities','/api/commerce','/api/platform','/api/onboarding']){assert.equal((await get(path)).status,401,path);checks++;}
    const sliding=accounts[accounts.length-1];
    const slidingHash=createHash('sha256').update(sliding.token).digest('hex');
    const lifetime=30*24*60*60*1000;
    const beforeRenew=Date.now();
    db.run('UPDATE sessions SET expiresAt=? WHERE hash=?',beforeRenew+60*60*1000,slidingHash);
    const renewal=await get('/api/community?view=member',sliding.token);
    assert.equal(renewal.status,200);await renewal.text();
    assert.match(renewal.headers.get('set-cookie')??'',/Max-Age=2592000/i);
    const renewedExpiry=db.one<{expiresAt:number}>('SELECT expiresAt FROM sessions WHERE hash=?',slidingHash)!.expiresAt;
    assert.ok(renewedExpiry>=beforeRenew+lifetime&&renewedExpiry<=Date.now()+lifetime);checks++;
    const publicRead=await get('/api/activities/public',sliding.token);assert.equal(publicRead.status,200);await publicRead.text();
    assert.equal(publicRead.headers.get('set-cookie'),null);
    assert.equal(db.one<{expiresAt:number}>('SELECT expiresAt FROM sessions WHERE hash=?',slidingHash)!.expiresAt,renewedExpiry);checks++;
    db.run('UPDATE sessions SET expiresAt=? WHERE hash=?',Date.now()-1,slidingHash);
    const expiredApi=await get('/api/community',sliding.token);assert.equal(expiredApi.status,401);await expiredApi.text();
    assert.equal(expiredApi.headers.get('set-cookie'),null);
    const expiredPage=await get('/portal',sliding.token);assert.equal(expiredPage.status,307);
    assert.equal(new URL(expiredPage.headers.get('location')!,base).pathname,'/login');checks++;
    const account=accounts[0];
    db.run('UPDATE members SET roles=? WHERE id=?',JSON.stringify(['member_common']),account.id);
    assert.equal((await get('/portal/membros',account.token)).status,307);checks++;
    assert.equal((await get('/api/landing',account.token)).status,403);checks++;
    db.run('UPDATE members SET archived=1 WHERE id=?',account.id);
    assert.equal((await get('/api/community',account.token)).status,401);checks++;
    const forged=encodeURIComponent(JSON.stringify({...auth.activeMemberSession(accounts[9].id),roles:['admin'],canManageBroadcast:true,canManageMinistries:true}));
    assert.equal((await get('/api/landing',forged)).status,401);checks++;
    console.log(JSON.stringify({scenarios:accounts.length,checks,result:'passed',scope:'HTTP route guards, personal API isolation, settings, stale and forged sessions',database:'temporary independent database'},null,2));
  }finally{child.kill();db.closeDatabase();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
