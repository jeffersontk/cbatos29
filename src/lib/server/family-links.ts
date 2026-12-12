import { randomUUID } from 'node:crypto';
import type { AppSession } from '../auth/session';
import {familyRelationships,type CommunityFamilyLink,type FamilyCandidate} from '../community/family-links';
import {resolveSession} from './auth';
import {all,one,run,transaction} from './db';
import {actorFor,canManageMember,findMember,type Actor} from './records';
import {boolean,choice,CommunityError,field,requireAccess,valid} from './validation';

type Link=Pick<CommunityFamilyLink,'id'|'memberId'|'relativeId'|'status'>;
function owner(actor:Actor,id:string){
 const member=findMember(id);requireAccess(actor.id===id||canManageMember(actor,member));
 valid(!member.archived,'Cadastro arquivado.');return member;
}
function linkFor(id:string){
 const link=one<Link>('SELECT id,memberId,relativeId,status FROM family_links WHERE id=?',id);
 valid(link,'Vínculo não encontrado.');
 valid(!findMember(link.memberId).archived&&!findMember(link.relativeId).archived,'Cadastro arquivado.');
 return link;
}
export function requestFamilyLink(actor:Actor,input:Record<string,unknown>){
 const memberId=field(input.memberId??actor.id,'titular',true);owner(actor,memberId);
 const relativeId=field(input.relativeId,'familiar',true);
 valid(relativeId!==memberId,'Selecione outra pessoa.');
 valid(!findMember(relativeId).archived,'Cadastro arquivado.');
 const relationship=choice(input.relationship,familyRelationships,'parentesco');
 valid(!one(`SELECT 1 FROM family_links WHERE status IN ('pending','accepted') AND ((memberId=? AND relativeId=?) OR (memberId=? AND relativeId=?))`,memberId,relativeId,relativeId,memberId),'Já existe um vínculo ou solicitação entre estas pessoas.');
 const id=randomUUID();run('INSERT INTO family_links(id,memberId,relativeId,relationship,status,requestedBy,createdAt) VALUES(?,?,?,?,?,?,?)',id,memberId,relativeId,relationship,'pending',actor.id,new Date().toISOString());return id;
}
export function respondFamilyLink(actor:Actor,input:Record<string,unknown>){
 const id=field(input.id,'vínculo',true),link=linkFor(id);requireAccess(actor.id===link.relativeId);
 const status=boolean(input.accept)?'accepted':'rejected';
 valid(link.status==='pending'||link.status===status,'Esta solicitação já foi respondida.');
 if(link.status==='pending') run('UPDATE family_links SET status=?,respondedAt=? WHERE id=?',status,new Date().toISOString(),id);
 return id;
}
export function removeFamilyLink(actor:Actor,input:Record<string,unknown>){
 const id=field(input.id,'vínculo',true),link=linkFor(id);
 if(actor.id!==link.relativeId) owner(actor,link.memberId);
 if(link.status==='pending'||link.status==='accepted') run("UPDATE family_links SET status='cancelled',respondedAt=? WHERE id=?",new Date().toISOString(),id);
 return id;
}
const normalize=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function searchFamilyCandidates(credential:AppSession|string,input:{query?:unknown;memberId?:unknown}):FamilyCandidate[]{
 return transaction(()=>{
  const session=typeof credential==='string'?resolveSession(credential):credential;
  if(!session) throw new CommunityError('Entre para continuar.',401);
  const actor=actorFor(session),memberId=field(input.memberId??actor.id,'titular',true);owner(actor,memberId);
  const query=field(input.query,'busca',true,120);valid(query.length>=3,'Digite pelo menos 3 caracteres.');
  const key='family-search-'+actor.id,now=Date.now();run('DELETE FROM rate_limits WHERE expiresAt<=?',now);
  if((one<{count:number}>('SELECT count FROM rate_limits WHERE key=?',key)?.count??0)>=30) throw new CommunityError('Muitas buscas. Aguarde um minuto.',429);
  run('INSERT INTO rate_limits(key,count,expiresAt) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',key,now+60000);
  const tokens=normalize(query).split(/\s+/);
  return all<FamilyCandidate>(`SELECT id,name FROM members m WHERE archived=0 AND id<>? AND NOT EXISTS(SELECT 1 FROM family_links f WHERE f.status IN ('pending','accepted') AND ((f.memberId=? AND f.relativeId=m.id) OR (f.relativeId=? AND f.memberId=m.id))) ORDER BY name COLLATE NOCASE`,memberId,memberId,memberId).filter(row=>tokens.every(token=>normalize(row.name).includes(token))).slice(0,10);
 });
}
