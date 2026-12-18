import {createHash, randomUUID} from "node:crypto";
import {resolveSession} from "./auth";
import {one,run,transaction} from "./db";
import {actorFor} from "./records";
import {boolean,CommunityError,emailAddress,field,object,phoneNumber,requireAccess,valid} from "./validation";

const days = ["Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado","Domingo"];
const normalize = (text:string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function importCellLeaders(token:string,input:unknown) {
  return transaction(()=>{
    const session=resolveSession(token);
    if(!session)throw new CommunityError("Entre para continuar.",401);
    const actor=actorFor(session); requireAccess(actor.admin);
    const raw=object(input), dryRun=boolean(raw.dryRun);
    valid(Array.isArray(raw.rows)&&raw.rows.length>0&&raw.rows.length<=2000,"Envie de 1 a 2000 registros.");
    const rows=raw.rows.map((value,index)=>{
      const r=object(value);
      valid(Object.keys(r).every(k=>["name","email","phone","day","time","neighborhood"].includes(k)),`Linha ${index+2}: campos inválidos.`);
      const name=field(r.name,"nome do líder",true),email=emailAddress(r.email),phone=phoneNumber(r.phone,false);
      const day=days.find(d=>normalize(d)===normalize(field(r.day,"dia",true)));
      valid(day,`Linha ${index+2}: dia inválido.`);
      const time=field(r.time??"","horário"); valid(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time),`Linha ${index+2}: horário inválido.`);
      const neighborhood=field(r.neighborhood??"","bairro");
      const fingerprint=createHash("sha256").update(JSON.stringify([email,day,time,normalize(neighborhood)])).digest("hex");
      return {name,email,phone,day,time,neighborhood,fingerprint};
    });
    const emails=new Set<string>(), fingerprints=new Set<string>(),names=new Set<string>();
    const report={dryRun,rows:rows.length,leaders:0,newLeaders:0,existingLeaders:0,newCells:0,skippedCells:0,pendingDetails:0};
    const members=new Map<string,string>();
    const now=new Date().toISOString();
    // Prefer the record with a known meeting location for the personal cell link.
    rows.sort((a,b)=>Number(!!b.neighborhood)-Number(!!a.neighborhood));
    for(const row of rows) {
      if(fingerprints.has(row.fingerprint)||one("SELECT fingerprint FROM cell_import_rows WHERE fingerprint=?",row.fingerprint)){report.skippedCells++;continue;}
      fingerprints.add(row.fingerprint);
      let memberId=members.get(row.email);
      if(!memberId) {
        const existing=one<{id:string;roles:string;archived:number;approved:number}>("SELECT id,roles,archived,approved FROM members WHERE email=?",row.email);
        valid(!existing?.archived,"Um líder está arquivado. Restaure o cadastro antes de importar.");
        valid(!existing||existing.approved===1,"Um líder existente está pendente de aprovação. Revise o cadastro antes de importar.");
        memberId=existing?.id??randomUUID();
        if(existing){
          report.existingLeaders++;
          if(!dryRun)run("UPDATE members SET roles=? WHERE id=?",JSON.stringify([...new Set([...JSON.parse(existing.roles),"cell_leader"])]),memberId);
        } else {
          report.newLeaders++;
          if(!dryRun){
            run("INSERT INTO members(id,name,email,phone,neighborhood,roles,approved,source,churchMember,status) VALUES(?,?,?,?,?,?,1,'imported',1,'Ativo')",memberId,row.name,row.email,row.phone,row.neighborhood,JSON.stringify(["member_common","cell_leader"]));
            run("INSERT INTO member_preregistrations(memberId,createdAt) VALUES(?,?)",memberId,now);
          }
        }
        members.set(row.email,memberId);emails.add(row.email);
      }
      const multiple=rows.filter(r=>r.email===row.email).length>1;
      const name=field(`Célula de ${row.name}${multiple?` · ${row.day}${row.time?` ${row.time}`:""}`:""}`,"nome da célula",true);
      valid(!names.has(normalize(name)),"Há células com o mesmo nome gerado. Revise os registros."); names.add(normalize(name));
      valid(!one("SELECT id FROM cells WHERE name=?",name),"Já existe uma célula com o nome gerado. Revise antes de importar.");
      if(!row.neighborhood||!row.time)report.pendingDetails++;
      report.newCells++;
      if(!dryRun){
        const id=randomUUID();
        run("INSERT INTO cells(id,name,neighborhood,capacity,schedule,leaderId,focus) VALUES(?,?,?,20,?,?,?)",id,name,row.neighborhood||"A informar",`${row.day} · ${row.time||"Horário a confirmar"}`,memberId,!row.neighborhood||!row.time?"Completar horário e/ou bairro com a liderança.":"");
        run("INSERT INTO cell_import_rows(fingerprint,cellId,memberId,createdAt) VALUES(?,?,?,?)",row.fingerprint,id,memberId,now);
        run("UPDATE members SET cellId=? WHERE id=? AND cellId IS NULL",id,memberId);
      }
    }
    report.leaders=emails.size;
    if(!dryRun)run("INSERT INTO audit VALUES(?,?,?,?,?)",randomUUID(),actor.id,"cell.leaders.import",JSON.stringify(report),now);
    return report;
  });
}
