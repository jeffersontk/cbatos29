import assert from 'node:assert/strict';
import {test,beforeEach,afterEach} from 'node:test';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {NextRequest} from 'next/server';
import {createSession,registerAccount,resolveSession,revokeSession} from '../src/lib/server/auth';
import {closeDatabase,one,run} from '../src/lib/server/db';
import {AUTH_COOKIE_NAME} from '../src/lib/auth/session';
import {proxy} from '../src/proxy';

const day=24*60*60*1000, lifetime=30*day;
const epoch=Date.UTC(2026,11,12,12);
let directory:string, clock:number;
const originalNow=Date.now;
beforeEach(()=>{
  directory=mkdtempSync(join(tmpdir(),'atos29-session-renewal-'));
  Object.assign(process.env,{NODE_ENV:'test',COMMUNITY_DB_PATH:join(directory,'test.sqlite'),APP_BASE_URL:'https://atos.example.test'});
  clock=epoch;Date.now=()=>clock;
});
afterEach(()=>{Date.now=originalNow;closeDatabase();rmSync(directory,{recursive:true,force:true});});
function account(){return registerAccount({name:'Pessoa',email:'person@example.test',phone:'21999990000',neighborhood:'Centro',password:'session-test-password'});}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex');
function expiry(token:string){return one<{expiresAt:number}>('SELECT expiresAt FROM sessions WHERE hash=?',hash(token))?.expiresAt;}
function request(token:string,path='/portal',headers:Record<string,string>={},method='GET'){
  return proxy(new NextRequest('https://atos.example.test'+path,{method,headers:{cookie:`${AUTH_COOKIE_NAME}=${token}`,...headers}}));
}
test('new sessions have a 30-day server lifetime and persist only a token hash',()=>{
  const token=createSession(account().memberId!);
  assert.equal(expiry(token),epoch+lifetime);
  assert.equal(one<{hash:string}>('SELECT hash FROM sessions')!.hash,hash(token));
});
test('authenticated use renews both database and protected browser cookie for 30 more days',()=>{
  const token=createSession(account().memberId!);
  clock+=29*day;
  const response=request(token,'/portal/celulas');
  assert.equal(response.status,200);
  assert.equal(expiry(token),clock+lifetime);
  const cookie=response.cookies.get(AUTH_COOKIE_NAME)!;
  assert.equal(cookie.value,token);assert.equal(cookie.maxAge,lifetime/1000);
  assert.equal(cookie.httpOnly,true);assert.equal(cookie.sameSite,'lax');assert.equal(cookie.path,'/');
  clock+=29*day;assert.ok(resolveSession(token));
  request(token);assert.equal(expiry(token),clock+lifetime);
  clock+=lifetime;assert.equal(resolveSession(token),null);
  const expired=request(token);assert.equal(expired.status,307);
  assert.equal(new URL(expired.headers.get('location')!).pathname,'/login');
  assert.equal(expiry(token),clock);
  assert.notEqual(expired.cookies.get(AUTH_COOKIE_NAME)?.value,token);
});
test('private API activity renews HTTPS cookies; public, prefetch and foreign requests do not',()=>{
  const token=createSession(account().memberId!);
  clock+=day;
  for(const [path,headers,method] of [
    ['/api/activities/public',{},'GET'],['/api/commerce/public',{},'GET'],['/api/commerce/receipt',{},'GET'],
    ['/portal',{'next-router-prefetch':'1'},'GET'],['/portal',{purpose:'prefetch'},'GET'],
    ['/api/activities',{'sec-fetch-site':'cross-site'},'GET'],
    ['/api/community',{origin:'https://outside.test'},'POST'],['/api/community',{},'POST'],['/api/community',{},'OPTIONS'],
    ['/api/landing',{origin:'https://outside.test'},'PUT'],['/api/broadcast',{},'PUT'],
  ] as Array<[string,Record<string,string>,string]>){
    const response=request(token,path,headers,method);
    assert.equal(expiry(token),epoch+lifetime,`${method} ${path}`);
    assert.equal(response.cookies.get(AUTH_COOKIE_NAME),undefined,path);
  }
  Object.assign(process.env,{NODE_ENV:'production'});
  const response=request(token,'/api/activities?view=member');
  assert.equal(response.cookies.get(AUTH_COOKIE_NAME)?.secure,true);
  assert.equal(expiry(token),clock+lifetime);
});
test('same-origin editor PUT activity also renews the session without requiring another navigation',()=>{
  const token=createSession(account().memberId!);
  clock+=29*day;
  const response=request(token,'/api/landing',{origin:'https://atos.example.test'},'PUT');
  assert.equal(expiry(token),clock+lifetime);
  assert.equal(response.cookies.get(AUTH_COOKIE_NAME)?.maxAge,lifetime/1000);
  clock+=day;
  request(token,'/api/commerce/checkout',{origin:'https://atos.example.test'},'POST');
  assert.equal(expiry(token),clock+lifetime);
});
test('renewal adopts valid legacy sessions, keeps devices independent and cannot revive revoked accounts',()=>{
  const member=account();const first=createSession(member.memberId!),second=createSession(member.memberId!);
  run('UPDATE sessions SET expiresAt=? WHERE hash=?',epoch+8*60*60*1000,hash(first));
  clock+=7*60*60*1000;
  request(first);assert.equal(expiry(first),clock+lifetime);assert.equal(expiry(second),epoch+lifetime);
  revokeSession(first);request(first);assert.equal(resolveSession(first),null);assert.equal(expiry(first),undefined);
  assert.ok(resolveSession(second));
  run('UPDATE members SET archived=1 WHERE id=?',member.memberId!);
  const response=request(second);assert.equal(response.status,307);assert.equal(expiry(second),epoch+lifetime);
  assert.notEqual(response.cookies.get(AUTH_COOKIE_NAME)?.value,second);
});
