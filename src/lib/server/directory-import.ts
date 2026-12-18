import {createHash,randomUUID} from "node:crypto";
import {resolveSession} from "./auth";
import {all,one,run,transaction} from "./db";
import {actorFor} from "./records";
import {boolean,CommunityError,emailAddress,field,object,requireAccess,valid} from "./validation";
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");
const days=["Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado","Domingo"];
type Cell={id:string;name:string;capacity:number;networkId:string|null;archived:number};
type Account={id:string;name:string;email:string;roles:string;approved:number;archived:number};
export function reconcileDirectory(token:string,input:unknown){
 return transaction(()=>{
  const session=resolveSession(token);if(!session)throw new CommunityError("Entre para continuar.",401);
  const actor=actorFor(session);requireAccess(actor.admin);
  const raw=object(input),dryRun=boolean(raw.dryRun);
  valid(Array.isArray(raw.cells)&&raw.cells.length>0&&raw.cells.length<=2000,"Envie as células do relatório.");
  valid(Array.isArray(raw.ministries)&&raw.ministries.length<=500,"Revise os ministérios.");
  const mapping=object(raw.leaderEmails??{});
  const accounts=all<Account>("SELECT id,name,email,roles,approved,archived FROM members");
  function accountByEmail(email:string){const m=accounts.find(m=>m.email.toLowerCase()===emailAddress(email));valid(m&&m.approved&&!m.archived,"Liderança sem cadastro ativo. Revise o e-mail.");return m;}
  const sourceCells=all<Cell>("SELECT id,name,capacity,networkId,archived FROM cells");
  const sourceImports=all<{fingerprint:string;cellId:string;memberId:string}>("SELECT fingerprint,cellId,memberId FROM cell_import_rows");
  const parsed=raw.cells.map(value=>{
   const r=object(value),name=field(r.officialName,"nome oficial",true),email=emailAddress(r.email),leaderName=field(r.leaderName??"","nome da liderança");
   const day=days.find(d=>norm(d)===norm(field(r.day,"dia",true)));valid(day,"Dia inválido.");
   const time=field(r.time??"","horário"),neighborhood=field(r.neighborhood??"","bairro"),postalCode=field(r.postalCode??"","CEP");
   valid(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time),"Horário inválido.");
   const fingerprint=createHash("sha256").update(JSON.stringify([email,day,time,norm(neighborhood)])).digest("hex");
   const imported=sourceImports.find(i=>i.fingerprint===fingerprint);valid(imported,"Há uma linha sem correspondência na importação original. Revise o lote.");
   const account=accountByEmail(email);valid(account.id===imported.memberId,"Liderança divergente da importação original.");
   return {name,email,leaderName,day,time,neighborhood,postalCode,imported,account};
  });
  valid(new Set(parsed.map(r=>r.imported.fingerprint)).size===parsed.length,"Há linhas repetidas no relatório.");
  const groups=new Map<string,typeof parsed>();for(const row of parsed){const k=norm(row.name);groups.set(k,[...(groups.get(k)??[]),row]);}
  const report={dryRun,officialCells:0,cellLeaderLinks:0,archivedDuplicates:0,archivedRoleRecords:0,networkCoordinators:0,generalCellLeaders:0,ministryRegistrations:0,activeMinistries:0,pendingMinistries:0,ministryLeaderLinks:0,pendingLeaderLinks:0,invalidPostalCodes:parsed.filter(r=>r.postalCode&&!/^\d{8}$/.test(r.postalCode)).length};
  const now=new Date().toISOString();
  const assignedNames=new Set<string>();
  function grant(account:Account,role:string){const roles=[...new Set([...JSON.parse(account.roles),role])];account.roles=JSON.stringify(roles);if(!dryRun)run("UPDATE members SET roles=? WHERE id=?",account.roles,account.id);}
  function archiveAlias(sourceId:string,targetId:string|null){
   if(sourceId===targetId)return;
   const source=sourceCells.find(c=>c.id===sourceId)!;valid(source,"Célula original não encontrada.");
   if(targetId){if(!source.archived)report.archivedDuplicates++;}
   else {if(!source.archived)report.archivedRoleRecords++;valid(!one("SELECT id FROM members WHERE cellId=? AND id NOT IN (SELECT memberId FROM cell_import_rows WHERE cellId=?)",sourceId,sourceId),"Um registro de cargo possui participantes externos. Revise antes de consolidar.");valid(!one("SELECT r.id FROM cell_requests r WHERE r.cellId=? AND r.status='pending'",sourceId),"Um registro de cargo possui solicitações pendentes. Revise antes de consolidar.");}
   if(!dryRun){
    run("UPDATE members SET cellId=? WHERE cellId=?",targetId,sourceId);
    if(targetId){run("UPDATE cell_requests SET cellId=? WHERE cellId=?",targetId,sourceId);run("UPDATE cell_import_rows SET cellId=? WHERE cellId=?",targetId,sourceId);}
    else {run("UPDATE family SET linkedToCell=0 WHERE memberId IN (SELECT memberId FROM cell_import_rows WHERE cellId=?)",sourceId);}
    run("DELETE FROM cell_additional_leaders WHERE cellId=?",sourceId);
    run("UPDATE cells SET archived=1,leaderId=NULL,coLeaderId=NULL WHERE id=?",sourceId);
    run("INSERT INTO cell_merge_aliases(sourceId,targetId) VALUES(?,?) ON CONFLICT(sourceId) DO UPDATE SET targetId=excluded.targetId",sourceId,targetId);
   }
  }
  for(const [key,rows] of groups){
   const leaderIds=[...new Set(rows.map(r=>r.account.id))];
   const sourceIds=[...new Set(rows.map(r=>r.imported.cellId))];
   if(key.startsWith("celula ")){
    report.officialCells++;report.cellLeaderLinks+=leaderIds.length;
    valid(new Set(rows.map(r=>JSON.stringify([r.day,r.time,norm(r.neighborhood)]))).size===1,"Há horários ou locais divergentes para a mesma célula.");
    const validPostalCodes=[...new Set(rows.map(r=>r.postalCode).filter(p=>/^\d{8}$/.test(p)))];valid(validPostalCodes.length<=1,"Há CEPs divergentes para a mesma célula.");
    const existing=sourceCells.filter(c=>norm(c.name)===key&&!c.archived);valid(existing.length<=1,"Nome oficial duplicado no cadastro.");
    valid(!existing.length||sourceIds.includes(existing[0].id),"O nome oficial já pertence a outra célula. Revise a associação.");
    const targetId=existing[0]?.id??sourceIds[0];
    valid(!assignedNames.has(key),"Nome oficial repetido.");assignedNames.add(key);
    const networks=[...new Set(sourceIds.map(id=>sourceCells.find(c=>c.id===id)?.networkId).filter(Boolean))];valid(networks.length<=1,"Células a consolidar estão em redes diferentes.");
    const occupantCount=one<{n:number}>("SELECT count(*) n FROM members WHERE archived=0 AND cellId IN (SELECT value FROM json_each(?))",JSON.stringify(sourceIds))!.n;
    const familyCount=one<{n:number}>("SELECT count(*) n FROM family f JOIN members m ON m.id=f.memberId WHERE m.archived=0 AND f.linkedToCell=1 AND m.cellId IN (SELECT value FROM json_each(?))",JSON.stringify(sourceIds))!.n;
    const capacity=Math.max(20,occupantCount+familyCount,...sourceIds.map(id=>sourceCells.find(c=>c.id===id)!.capacity));
    for(const row of rows)grant(row.account,"cell_leader");
    for(const id of sourceIds)archiveAlias(id,targetId);
    if(!dryRun){
     run("UPDATE cells SET name=?,neighborhood=?,schedule=?,capacity=?,leaderId=?,coLeaderId=?,networkId=?,archived=0 WHERE id=?",rows[0].name,rows[0].neighborhood||"A informar",`${rows[0].day} · ${rows[0].time||"Horário a confirmar"}`,capacity,leaderIds[0],leaderIds[1]??null,networks[0]??null,targetId);
     if(validPostalCodes[0])run("UPDATE cells SET postalCode=? WHERE id=?",validPostalCodes[0],targetId);
     run("DELETE FROM cell_additional_leaders WHERE cellId=?",targetId);for(const id of leaderIds.slice(2))run("INSERT INTO cell_additional_leaders VALUES(?,?)",targetId,id);
     for(const id of leaderIds)run("UPDATE members SET cellId=? WHERE id=? AND cellId IS NULL",targetId,id);
    }
   }else{
    valid(["rede azul","rede amarela","rede vermelha","coordenador","pastor presidente"].includes(key),"Registro não reconhecido como célula, rede ou função.");
    if(key.startsWith("rede ")){
     const color=key==="rede azul"?"blue":key==="rede amarela"?"yellow":"red";
     const networks=all<{id:string}>("SELECT id FROM cell_networks WHERE color=?",color);valid(networks.length===1,"Revise o cadastro de redes antes de consolidar.");
     for(const row of rows){grant(row.account,"network_coordinator");report.networkCoordinators++;if(!dryRun)run("INSERT OR IGNORE INTO cell_network_coordinators VALUES(?,?)",networks[0].id,row.account.id);}
    }else if(key==="coordenador"){for(const row of rows)grant(row.account,"cells_general_leader");report.generalCellLeaders+=leaderIds.length;}
    // A pastor title does not grant platform administration.
    for(const id of sourceIds)archiveAlias(id,null);
   }
  }
  if(!dryRun){
   // Remove only the cell-leader role mistakenly assigned to non-cell rows.
   for(const row of parsed.filter(r=>["coordenador","pastor presidente"].includes(norm(r.name)))){
    const leads=one("SELECT id FROM cells WHERE archived=0 AND (leaderId=? OR coLeaderId=? OR EXISTS(SELECT 1 FROM cell_additional_leaders al WHERE al.cellId=cells.id AND al.memberId=?))",row.account.id,row.account.id,row.account.id);
    if(!leads){row.account.roles=JSON.stringify(JSON.parse(row.account.roles).filter((role:string)=>role!=="cell_leader"));run("UPDATE members SET roles=? WHERE id=?",row.account.roles,row.account.id);}
   }
  }
  const ministryGroups=new Map<string,{name:string;profile:string;leaders:string[]}>();
  for(const value of raw.ministries){const r=object(value),name=field(r.name,"ministério",true),profile=field(r.profile,"perfil",true),leaderName=field(r.leaderName,"liderança",true);const k=norm(name);const group=ministryGroups.get(k)??{name,profile,leaders:[]};if(!group.leaders.some(n=>norm(n)===norm(leaderName)))group.leaders.push(leaderName);ministryGroups.set(k,group);}
  const ministries=all<{id:string;name:string;archived:number}>("SELECT id,name,archived FROM act_ministries");
  for(const [key,group] of ministryGroups){
   report.ministryRegistrations++;
   const resolved:Account[]=[],pending:string[]=[];
   for(const name of group.leaders){const mapped=mapping[name];let found:Account|undefined;
    if(mapped!==undefined)found=accountByEmail(emailAddress(mapped));else{const matches=[...new Map([...parsed.filter(r=>r.leaderName&&norm(r.leaderName)===norm(name)).map(r=>r.account),...accounts.filter(a=>norm(a.name)===norm(name)&&a.approved&&!a.archived)].map(a=>[a.id,a])).values()];valid(matches.length<=1,"Nome de liderança ambíguo. Informe o e-mail.");found=matches[0];}
    if(found){if(!resolved.some(a=>a.id===found!.id))resolved.push(found);}else pending.push(name);
   }
   report.ministryLeaderLinks+=resolved.length;report.pendingLeaderLinks+=pending.length;
   const matches=ministries.filter(m=>norm(m.name)===key);valid(matches.length<=1,"Há ministérios duplicados com o mesmo nome.");
   const existing=matches[0];valid(!existing?.archived,"Restaure o ministério antes de consolidar a liderança.");
   let ministryId=existing?.id??null;
   if(resolved.length){report.activeMinistries++;ministryId??=randomUUID();for(const member of resolved)grant(member,"ministry_leader");
    if(!dryRun){
     if(!existing)run("INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES(?,?,?,?,'[]')",ministryId,group.name,group.profile==="NÃO INFORMADO"?"":`Perfil: ${group.profile}`,resolved[0].id);
     else run("UPDATE act_ministries SET leaderId=? WHERE id=?",resolved[0].id,ministryId);
     // Keep any additional leadership already maintained in the platform.
     for(const member of resolved.slice(1))run("INSERT OR IGNORE INTO ministry_additional_leaders VALUES(?,?)",ministryId,member.id);
     run("DELETE FROM ministry_additional_leaders WHERE ministryId=? AND memberId=?",ministryId,resolved[0].id);
     for(const member of resolved){const vol=one<{id:string}>("SELECT id FROM ministry_volunteers WHERE ministryId=? AND memberId=?",ministryId,member.id);if(!vol)run("INSERT INTO ministry_volunteers VALUES(?,?,?,?,1)",randomUUID(),ministryId,member.id,"Liderança");else run("UPDATE ministry_volunteers SET active=1 WHERE id=?",vol.id);}
    }
   }else report.pendingMinistries++;
   if(!dryRun)run("INSERT INTO ministry_import_directory(nameKey,name,profile,ministryId,pendingLeaders) VALUES(?,?,?,?,?) ON CONFLICT(nameKey) DO UPDATE SET name=excluded.name,profile=excluded.profile,ministryId=excluded.ministryId,pendingLeaders=excluded.pendingLeaders",key,group.name,group.profile,ministryId,JSON.stringify(pending));
  }
  if(!dryRun)run("INSERT INTO audit VALUES(?,?,?,?,?)",randomUUID(),actor.id,"directory.reconcile",JSON.stringify(report),now);
  return report;
 });
}
