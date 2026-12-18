import assert from "node:assert/strict";
import {beforeEach,afterEach,test} from "node:test";
import {closeDatabase,one,run} from "../src/lib/server/db";
import {createSession} from "../src/lib/server/auth";
import {importCellLeaders} from "../src/lib/server/cell-import";
import {getOnboarding,completeOnboarding} from "../src/lib/server/onboarding";
let admin:string,previous:string|undefined;
beforeEach(()=>{
 closeDatabase(); previous=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
 run("INSERT INTO members(id,name,email,roles,approved) VALUES('admin','Admin','admin@test.example','[\"admin\"]',1)");
 admin=createSession("admin");
});
afterEach(()=>{closeDatabase();if(previous===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=previous;});
const row={name:"Líder da Igreja",email:"leader@test.example",phone:"21999998888",day:"TERÇA-FEIRA",time:"20:30",neighborhood:"Centro"};
const count=(table:string)=>one<{n:number}>(`SELECT count(*) n FROM ${table}`)!.n;
test("preview does not mutate; import creates one passwordless leader for distinct cells and is idempotent",()=>{
 const rows=[row,{...row,day:"DOMINGO",time:"",neighborhood:""},row];
 const preview=importCellLeaders(admin,{dryRun:true,rows});
 assert.equal(preview.newLeaders,1);assert.equal(preview.newCells,2);assert.equal(preview.skippedCells,1);
 assert.equal(count("members"),1);assert.equal(count("cells"),0);
 const result=importCellLeaders(admin,{dryRun:false,rows});assert.equal(result.newCells,2);
 assert.equal(count("members"),2);assert.equal(count("cells"),2);
 const member=one<{id:string;passwordHash:string|null;roles:string}>("SELECT id,passwordHash,roles FROM members WHERE email=?",row.email)!;
 assert.equal(member.passwordHash,null);assert.deepEqual(JSON.parse(member.roles),["member_common","cell_leader"]);
 assert.equal(one<{n:number}>("SELECT count(*) n FROM cells WHERE leaderId=? AND capacity=20 AND networkId IS NULL",member.id)!.n,2);
 assert.equal(count("member_preregistrations"),1);
 const repeat=importCellLeaders(admin,{dryRun:false,rows});assert.equal(repeat.newCells,0);assert.equal(repeat.skippedCells,3);assert.equal(count("cells"),2);
});
test("only admins import and invalid later rows roll back all accounts and cells",()=>{
 run("INSERT INTO members(id,name,email,approved) VALUES('other','Other','other@test.example',1)");
 assert.throws(()=>importCellLeaders(createSession("other"),{dryRun:false,rows:[row]}),{status:403});
 assert.throws(()=>importCellLeaders("invalid",{dryRun:false,rows:[row]}),{status:401});
 assert.throws(()=>importCellLeaders(admin,{dryRun:false,rows:[row,{...row,email:"invalid"}]}));
 assert.equal(count("cells"),0);assert.equal(count("member_preregistrations"),0);
 assert.throws(()=>importCellLeaders(admin,{dryRun:false,rows:[{...row,roles:["admin"]}]}));
});
test("existing accounts retain their data and cumulative roles; archived or pending accounts block import",()=>{
 run("INSERT INTO members(id,name,email,roles,approved,phone) VALUES('existing','Existing',?,'[\"ebd_teacher\"]',1,'21912345678')",row.email);
 importCellLeaders(admin,{dryRun:false,rows:[row]});
 assert.deepEqual(JSON.parse(one<{roles:string}>("SELECT roles FROM members WHERE id='existing'")!.roles),["ebd_teacher","cell_leader"]);
 assert.equal(one<{name:string}>("SELECT name FROM members WHERE id='existing'")!.name,"Existing");assert.equal(count("member_preregistrations"),0);
 run("UPDATE members SET approved=0 WHERE id='existing'");
 assert.throws(()=>importCellLeaders(admin,{dryRun:false,rows:[{...row,day:"QUINTA-FEIRA"}]}));
 assert.equal(count("cells"),1);
});
test("pre-registered leaders must confirm their own profile without changing roles or leadership",()=>{
 importCellLeaders(admin,{dryRun:false,rows:[row]});
 const id=one<{id:string}>("SELECT id FROM members WHERE email=?",row.email)!.id;
 const token=createSession(id),before=getOnboarding(token);
 assert.ok(before.registration);assert.equal(before.completed,false);
 assert.throws(()=>completeOnboarding(token,{ministryIds:[],cellId:before.currentCellId}));
 assert.throws(()=>completeOnboarding(token,{profile:{name:"Leader",phone:"",neighborhood:"Centro",roles:["admin"]},ministryIds:[],cellId:before.currentCellId}));
 const result=completeOnboarding(token,{profile:{name:"Nome confirmado",phone:"",neighborhood:"Novo bairro"},ministryIds:[],cellId:before.currentCellId});
 assert.equal(result.completed,true);assert.equal(result.registration,undefined);
 assert.equal(one<{name:string}>("SELECT name FROM members WHERE id=?",id)!.name,"Nome confirmado");
 assert.equal(one<{leaderId:string}>("SELECT leaderId FROM cells")!.leaderId,id);
 assert.equal(one<{roles:string}>("SELECT roles FROM members WHERE id=?",id)!.roles,'["member_common","cell_leader"]');
});
