import assert from "node:assert/strict";
import { test,beforeEach,afterEach } from "node:test";
import { closeDatabase,run } from "../src/lib/server/db";
import { createSession } from "../src/lib/server/auth";
import { executeActivityAction as act } from "../src/lib/server/activities";
let original:string|undefined,admin:string,leader:string,sub:string,ministryId:string;
beforeEach(()=>{
  closeDatabase();original=process.env.COMMUNITY_DB_PATH;process.env.COMMUNITY_DB_PATH=":memory:";
  for(const [id,role] of [["admin","admin"],["leader","ministry_leader"],["sub","ministry_subleader"]])run("INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)",id,id,`${id}@example.test`,JSON.stringify([role]));
  admin=createSession("admin");leader=createSession("leader");sub=createSession("sub");
  ministryId=act(admin,"ministry.save",{ministry:{name:"Gênesis",leaderId:"leader",openRoles:["Operador"]}}).data.ministries[0].id;
});
afterEach(()=>{closeDatabase();if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;});
test("inline role creation appends against the current catalog and preserves other functions",()=>{
  act(leader,"ministry.role.create",{id:ministryId,name:" Fotógrafo "});
  const result=act(leader,"ministry.role.create",{id:ministryId,name:"Stories"});
  assert.deepEqual(result.data.ministries.find(item=>item.id===ministryId)!.openRoles,["Operador","Fotógrafo","Stories"]);
  assert.throws(()=>act(leader,"ministry.role.create",{id:ministryId,name:"fotógrafo"}),{status:400});
});
test("inline role creation rejects unauthorized actors and invalid values",()=>{
  assert.throws(()=>act(sub,"ministry.role.create",{id:ministryId,name:"Função não autorizada"}),{status:403});
  for(const name of [" ","a".repeat(81)])assert.throws(()=>act(leader,"ministry.role.create",{id:ministryId,name}),{status:400});
  act(leader,"ministry.roles.save",{id:ministryId,roles:Array.from({length:50},(_,i)=>`Função ${i}`)});
  assert.throws(()=>act(leader,"ministry.role.create",{id:ministryId,name:"Acima do limite"}),{status:400});
});
