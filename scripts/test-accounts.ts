import assert from "node:assert/strict";
import { randomBytes,scryptSync } from "node:crypto";
import { existsSync,mkdirSync,readFileSync,writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { authenticate,createSession,resolveSession,revokeSession } from "../src/lib/server/auth";
import { closeDatabase,one,run,transaction } from "../src/lib/server/db";
import { getLandingDocument } from "../src/lib/server/landing";
import { canAccessDashboardPath,type AppUserRole } from "../src/lib/auth/session";

const profiles:{key:string;name:string;roles:AppUserRole[];church?:boolean;entrepreneur?:boolean;route?:string}[]=[
  {key:"admin",name:"Administrador",roles:["admin"],route:"/dashboard/landing"},
  {key:"geral-ministerios",name:"Liderança geral dos ministérios",roles:["ministries_general_leader"],route:"/dashboard/ministries"},
  {key:"lider-ministerio",name:"Líder do ministério",roles:["ministry_leader"],route:"/dashboard/ministries"},
  {key:"sublider-ministerio",name:"Sublíder do ministério",roles:["ministry_subleader"],route:"/dashboard/ministries"},
  {key:"lider-subgrupo",name:"Líder do subgrupo",roles:["member_common"],route:"/dashboard/ministries"},
  {key:"transmissao",name:"Integrante de Transmissão",roles:["member_common"],route:"/dashboard/transmission"},
  {key:"geral-celulas",name:"Liderança geral das células",roles:["cells_general_leader"],route:"/dashboard/cells"},
  {key:"coordenador-rede",name:"Coordenação de rede",roles:["network_coordinator"],route:"/dashboard/cells"},
  {key:"lider-celula",name:"Líder de célula",roles:["cell_leader"],route:"/dashboard/cells"},
  {key:"colider-celula",name:"Segundo líder de célula",roles:["cell_leader"],route:"/dashboard/cells"},
  {key:"professor-ebd",name:"Professor de EBD",roles:["ebd_teacher"],route:"/dashboard/ebd"},
  {key:"membro",name:"Membro integrante da igreja",roles:["member_common"]},
  {key:"visitante",name:"Visitante cadastrado",roles:["member_common"],church:false},
  {key:"loja",name:"Responsável pela loja",roles:["store_manager"],route:"/dashboard/store"},
  {key:"empreendedor",name:"Empreendedor verificado",roles:["member_common"],entrepreneur:true},
  {key:"multifuncoes",name:"Membro com responsabilidades acumuladas",roles:["ministry_leader","cell_leader","ebd_teacher"],route:"/dashboard/ministries"},
];
const id=(key:string)=>`test-access-v1-${key}`;
const email=(key:string)=>`${key}.teste@cbatos29.local`;

function main(){
  if(process.env.NODE_ENV==="production" || process.env.VERCEL) throw new Error("Contas de teste somente no ambiente local.");
  const credentialsPath=resolve("data/test-accounts.json");
  const previous=existsSync(credentialsPath)?JSON.parse(readFileSync(credentialsPath,"utf8")) as {password:string}:null;
  if(!previous && one("SELECT id FROM members WHERE id LIKE 'test-access-v1-%' LIMIT 1")) throw new Error("Contas de teste já existem sem o arquivo original de credenciais. Nenhuma senha foi alterada.");
  const password=previous?.password??`Atos29!Teste-${randomBytes(6).toString("hex")}`;
  assert.ok(password.length>=16);
  const accounts=profiles.map(profile=>({profile:profile.name,email:email(profile.key)}));
  mkdirSync(resolve("data"),{recursive:true});
  // Write credentials before the transaction so an interrupted rerun never resets a password.
  writeFileSync(credentialsPath,JSON.stringify({password,accounts},null,2),{mode:0o600});
  transaction(()=>{
    for(const profile of profiles){
      const found=one<{id:string;email:string}>("SELECT id,email FROM members WHERE id=? OR email=?",id(profile.key),email(profile.key));
      if(found){assert.equal(found.id,id(profile.key),"E-mail já pertence a outro cadastro.");assert.equal(found.email,email(profile.key));if(!previous) throw new Error("Contas já existem sem arquivo de credenciais. Nenhuma senha foi alterada.");continue;}
      const salt=randomBytes(16).toString("hex");
      const hash=salt+"."+scryptSync(password,salt,64).toString("hex");
      run(`INSERT INTO members(id,name,email,passwordHash,source,roles,approved,status,churchMember,entrepreneurVerified,neighborhood)
        VALUES(?,?,?,?,'staff',?,1,'Ativo',?,?,'Campo Grande')`,id(profile.key),`Teste · ${profile.name}`,email(profile.key),hash,JSON.stringify(profile.roles),Number(profile.church!==false),Number(!!profile.entrepreneur));
    }
    run("INSERT INTO act_ministries(id,name,description,leaderId,subLeaderId,openRoles) VALUES(?,?,?,?,?,'[\"Operador\"]') ON CONFLICT(id) DO NOTHING",id("genesis"),"Gênesis (teste)","Equipe fictícia para testar hierarquia e transmissão.",id("lider-ministerio"),id("sublider-ministerio"));
    run("INSERT INTO act_ministries(id,name,description,leaderId,openRoles) VALUES(?,?,?,?,'[]') ON CONFLICT(id) DO NOTHING",id("ministerio-multi"),"Ministério multifunções (teste)","Validação de responsabilidades acumuladas.",id("multifuncoes"));
    for(const key of ["lider-ministerio","sublider-ministerio","lider-subgrupo","transmissao","membro","multifuncoes"]){
      run("INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES(?,?,?,'Operador',1) ON CONFLICT DO NOTHING",id(`volunteer-${key}`),id("genesis"),id(key));
    }
    run("INSERT INTO ministry_groups(id,ministryId,name,leaderId,archived) VALUES(?,?,'Transmissão',?,0) ON CONFLICT(id) DO NOTHING",id("transmission"),id("genesis"),id("lider-subgrupo"));
    for(const key of ["lider-subgrupo","transmissao","multifuncoes"]){run("INSERT OR IGNORE INTO ministry_group_members(groupId,memberId) VALUES(?,?)",id("transmission"),id(key));}
    const document=getLandingDocument();
    if(!document.settings.broadcastGroupId){
      run(`INSERT INTO landing_settings(id,settings,revision,updatedAt,updatedBy) VALUES(1,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET settings=excluded.settings,revision=excluded.revision,updatedAt=excluded.updatedAt,updatedBy=excluded.updatedBy`,JSON.stringify({...document.settings,broadcastGroupId:id("transmission")}),document.revision+1,new Date().toISOString(),id("admin"));
    }else if(document.settings.broadcastGroupId!==id("transmission")){
      const group=one<{ministryId:string}>("SELECT ministryId FROM ministry_groups WHERE id=? AND archived=0",document.settings.broadcastGroupId);
      assert.ok(group,"O grupo de transmissão configurado está indisponível.");
      run("INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active) VALUES(?,?,?,'Operador de teste',1) ON CONFLICT DO NOTHING",id("broadcast-existing"),group.ministryId,id("transmissao"));
      run("INSERT OR IGNORE INTO ministry_group_members(groupId,memberId) VALUES(?,?)",document.settings.broadcastGroupId,id("transmissao"));
    }
    run("INSERT INTO cell_networks(id,name,color) VALUES(?,'Rede Azul (teste)','blue') ON CONFLICT(id) DO NOTHING",id("network"));
    run("INSERT OR IGNORE INTO cell_network_coordinators(networkId,memberId) VALUES(?,?)",id("network"),id("coordenador-rede"));
    run("INSERT INTO cells(id,name,neighborhood,leaderId,coLeaderId,networkId,schedule,capacity) VALUES(?,'Célula de acesso (teste)','Campo Grande',?,?,?,'Sexta às 19h30',20) ON CONFLICT(id) DO NOTHING",id("cell"),id("lider-celula"),id("colider-celula"),id("network"));
    run("INSERT INTO cells(id,name,neighborhood,leaderId,networkId,schedule,capacity) VALUES(?,'Célula multifunções (teste)','Campo Grande',?,?,'Quarta às 20h',20) ON CONFLICT(id) DO NOTHING",id("cell-multi"),id("multifuncoes"),id("network"));
    for(const key of ["membro","lider-celula","colider-celula","transmissao"]){run("UPDATE members SET cellId=coalesce(cellId,?) WHERE id=?",id("cell"),id(key));}
    for(const [suffix,teacher] of [["class","professor-ebd"],["class-multi","multifuncoes"]]){
      run("INSERT INTO ebd_classes(id,name,description,teacherId,capacity,room,visibility) VALUES(?,?,?, ?,30,'Sala de testes','members') ON CONFLICT(id) DO NOTHING",id(suffix),`EBD ${teacher==="professor-ebd"?"de acesso":"multifunções"} (teste)`,"Turma fictícia para testar professor e alunos.",id(teacher));
    }
    run("INSERT INTO ebd_enrollments(id,classId,memberId,status) VALUES(?,?,?,'active') ON CONFLICT DO NOTHING",id("enrollment"),id("class"),id("membro"));
  });
  for(const profile of profiles){
    const account=authenticate(email(profile.key),password);assert.ok(account,`Falha no login ${profile.key}`);
    const token=createSession(account.memberId!);
    try {
      const session=resolveSession(token)!;
      if(profile.route) assert.equal(canAccessDashboardPath(session,profile.route),true,profile.key);
      if(["membro","visitante","empreendedor"].includes(profile.key)) assert.equal(canAccessDashboardPath(session,"/dashboard"),false,profile.key);
      if(profile.key!=="admin") assert.equal(canAccessDashboardPath(session,"/dashboard/landing"),false,profile.key);
    }finally{revokeSession(token);}
  }
  const markdown=`# Contas locais de teste\n\nAcesso: http://localhost:3000/login\n\nSenha compartilhada somente para estas contas fictícias: \`${password}\`\n\n| Perfil | E-mail |\n|---|---|\n${accounts.map(account=>`| ${account.profile} | ${account.email} |`).join("\n")}\n\nContas e recursos fictícios, separados dos registros existentes. Reexecutar npm run db:test-accounts preserva as senhas e os ajustes já feitos.\n`;
  writeFileSync(resolve("data/test-accounts.md"),markdown,{mode:0o600});
  console.log(JSON.stringify({verified:accounts.length,password,accounts,credentials:resolve("data/test-accounts.md")},null,2));
}
try{main();}catch(error){console.error(error instanceof Error?error.message:"Falha ao criar contas de teste.");process.exitCode=1;}finally{closeDatabase();}
