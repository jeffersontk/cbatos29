import {randomUUID} from "node:crypto";
import type {MemberOnboardingData} from "../community/onboarding";
import {resolveSession} from "./auth";
import {all,one,run,transaction} from "./db";
import {actorFor,getPublicCells,type Actor} from "./records";
import {requestCell} from "./cells";
import {ministryAction} from "./activities/ministry";
import {CommunityError,field,object,requireAccess,valid,phoneNumber} from "./validation";

function actor(token:string) {
  const session=resolveSession(token);
  if(!session)throw new CommunityError("Entre para continuar.",401);
  return actorFor(session);
}
function dataFor(current:Actor):MemberOnboardingData {
  const registration=one("SELECT memberId FROM member_preregistrations WHERE memberId=? AND completedAt IS NULL",current.id);
  return {
    ...(registration?{registration:{name:current.member.name,email:current.member.email,phone:current.member.phone,neighborhood:current.member.neighborhood}}:{}),
    memberId:current.id,canComplete:current.member.approved,eligibilityMessage:current.member.approved?undefined:"Seu cadastro precisa ser conferido pela administração antes de solicitar novos vínculos. Você pode continuar consultando o portal.",
    completed:!registration&&!!one("SELECT memberId FROM member_onboarding WHERE memberId=?",current.id),
    ministries:all("SELECT id,name FROM act_ministries WHERE archived=0 ORDER BY name COLLATE NOCASE"),
    cells:getPublicCells().map(({id,name,neighborhood,leaders})=>({id,name,neighborhood,leaders})),
    currentCellId:current.member.cellId,
    pendingCellId:one<{cellId:string}>("SELECT cellId FROM cell_requests WHERE memberId=? AND status='pending'",current.id)?.cellId??null,
    selectedMinistryIds:all<{id:string}>(`SELECT m.id FROM act_ministries m WHERE m.archived=0 AND
      (EXISTS(SELECT 1 FROM ministry_volunteers v WHERE v.ministryId=m.id AND v.memberId=? AND v.active=1)
      OR EXISTS(SELECT 1 FROM ministry_interests i WHERE i.ministryId=m.id AND i.memberId=? AND i.status IN ('new','conversation','integrated')))
      ORDER BY m.name COLLATE NOCASE`,current.id,current.id).map(row=>row.id),
  };
}
export function getOnboarding(token:string):MemberOnboardingData {
  return transaction(()=>dataFor(actor(token)),"read");
}
export function completeOnboarding(token:string,input:unknown):MemberOnboardingData {
  return transaction(()=>{
    const current=actor(token);
    requireAccess(current.member.approved);
    const raw=object(input);
    valid(Object.keys(raw).every(key=>["ministryIds","cellId","profile"].includes(key)),"Envie somente seus ministérios e sua célula.");
    const pendingRegistration=one("SELECT memberId FROM member_preregistrations WHERE memberId=? AND completedAt IS NULL",current.id);
    if(!pendingRegistration&&one("SELECT memberId FROM member_onboarding WHERE memberId=?",current.id))return dataFor(current);
    if(pendingRegistration) {
      const profile=object(raw.profile);
      valid(Object.keys(profile).every(key=>["name","phone","neighborhood"].includes(key)),"Revise os dados do cadastro.");
      const name=field(profile.name,"nome completo",true),phone=phoneNumber(profile.phone,false),neighborhood=field(profile.neighborhood,"bairro",true);
      run("UPDATE members SET name=?,phone=?,neighborhood=? WHERE id=?",name,phone,neighborhood,current.id);
    }
    valid(Array.isArray(raw.ministryIds) && raw.ministryIds.length<=50,"Selecione até 50 ministérios.");
    const ministryIds=raw.ministryIds.map(id=>field(id,"ministério",true,100));
    valid(new Set(ministryIds).size===ministryIds.length,"Selecione cada ministério apenas uma vez.");
    valid(raw.cellId===null || typeof raw.cellId==="string","Selecione uma célula válida.");
    const cellId=raw.cellId===null?null:field(raw.cellId,"célula",true,100);
    for(const id of ministryIds)valid(one("SELECT id FROM act_ministries WHERE id=? AND archived=0",id),"Um dos ministérios não está mais disponível. Atualize a lista.");
    if(cellId && current.member.cellId!==cellId) {
      const pending=one<{cellId:string}>("SELECT cellId FROM cell_requests WHERE memberId=? AND status='pending'",current.id);
      valid(!pending || pending.cellId===cellId,"Você já tem uma solicitação de célula pendente. Revise-a no seu perfil.");
      if(!pending)requestCell(current,cellId);
    }
    for(const ministryId of ministryIds) {
      const existing=one("SELECT id FROM ministry_volunteers WHERE memberId=? AND ministryId=? AND active=1",current.id,ministryId)
        || one("SELECT id FROM ministry_interests WHERE memberId=? AND ministryId=? AND status IN ('new','conversation','integrated')",current.id,ministryId);
      if(!existing)ministryAction(current,"ministry.interest",{ministryId,availability:"Participação informada no primeiro acesso. Aguardando confirmação da liderança."});
    }
    const createdAt=new Date().toISOString();
    run("INSERT INTO member_onboarding(memberId,completedAt) VALUES(?,?) ON CONFLICT(memberId) DO NOTHING",current.id,createdAt);
    if(pendingRegistration)run("UPDATE member_preregistrations SET completedAt=? WHERE memberId=?",createdAt,current.id);
    run("INSERT INTO audit(id,actorId,action,target,createdAt) VALUES(?,?,?,?,?)",randomUUID(),current.id,"member.onboarding",current.id,createdAt);
    return dataFor(current);
  });
}
