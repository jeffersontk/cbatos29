import assert from "node:assert/strict";
import test from "node:test";
import { closeDatabase, one, all, run } from "../src/lib/server/db";
import { seedDemo } from "../scripts/lib/demo-seed";
import { createSession } from "../src/lib/server/auth";
import { getActivitySnapshot, executeActivityAction } from "../src/lib/server/activities";

test("demo seed creates linked data once and preserves existing records and edits",()=>{
  closeDatabase();
  const original=process.env.COMMUNITY_DB_PATH;
  process.env.COMMUNITY_DB_PATH=":memory:";
  try {
    run("INSERT INTO members(id,name,email,roles,approved) VALUES('existing','Existing','existing@example.test','[\"admin\"]',1)");
    assert.deepEqual(seedDemo(),{members:400,cells:30,ministries:8,volunteers:400,ebdClasses:5,ebdEnrollments:395,networks:3,coordinators:6,cellCoLeaders:24});
    assert.equal(one<{n:number}>("SELECT count(*) n FROM members,json_each(members.roles) WHERE value='cells_general_leader'")!.n,1);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM members,json_each(members.roles) WHERE value='network_coordinator'")!.n,6);
    assert.deepEqual(all<{color:string;n:number}>("SELECT n.color,count(c.id) n FROM cell_networks n JOIN cells c ON c.networkId=n.id GROUP BY n.color ORDER BY n.color"),[{color:"blue",n:10},{color:"red",n:10},{color:"yellow",n:10}]);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cell_networks n WHERE (SELECT count(*) FROM cell_network_coordinators c WHERE c.networkId=n.id)<>2")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells WHERE coLeaderId IS NULL")!.n,6);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells c JOIN members m ON m.id=c.coLeaderId WHERE m.cellId<>c.id OR m.roles NOT LIKE '%cell_leader%' OR c.leaderId=c.coLeaderId OR m.approved<>1 OR m.archived<>0")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM members")!.n,401);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells")!.n,30);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM act_ministries")!.n,8);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ebd_classes")!.n,5);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ebd_enrollments")!.n,395);
    for(const group of all<{id:string;leaderId:string}>("SELECT id,leaderId FROM act_ministries")) {
      const token=createSession(group.leaderId);
      const data=getActivitySnapshot(token);
      assert.equal(data.volunteers.filter(v=>v.ministryId===group.id).length,50);
      assert.ok(data.volunteers.every(v=>v.ministryId===group.id));
      const volunteer=data.volunteers[0];
      executeActivityAction(token,"volunteer.save",{volunteer:{id:volunteer.id,role:volunteer.role,active:true}});
      assert.throws(()=>executeActivityAction(token,"ministry.save",{ministry:{id:group.id==="mock-v1-ministry-001"?"mock-v1-ministry-002":"mock-v1-ministry-001",name:"Forbidden"}}));
      executeActivityAction(token,"event.save",{event:{title:"Evento da liderança",location:"Igreja",status:"published",visibility:"members",capacity:50,startAt:new Date(Date.now()+86400000).toISOString(),endAt:new Date(Date.now()+90000000).toISOString()}});
    }
    for(const group of all<{id:string;teacherId:string}>("SELECT id,teacherId FROM ebd_classes")) {
      const token=createSession(group.teacherId);
      const data=getActivitySnapshot(token);
      assert.equal(data.enrollments.length,79);
      assert.ok(data.enrollments.every(e=>e.classId===group.id));
      assert.ok(!data.enrollments.some(e=>e.memberId===group.teacherId));
      executeActivityAction(token,"class.save",{class:{id:group.id,name:data.classes.find(c=>c.id===group.id)!.name}});
      assert.throws(()=>executeActivityAction(token,"class.save",{class:{id:group.id==="mock-v1-ebd-class-001"?"mock-v1-ebd-class-002":"mock-v1-ebd-class-001",name:"Forbidden"}}));
    }
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ebd_classes c JOIN members m ON m.id=c.teacherId WHERE m.roles NOT LIKE '%ebd_teacher%' OR m.approved<>1 OR m.archived<>0")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ebd_classes c WHERE (SELECT count(*) FROM ebd_enrollments e WHERE e.classId=c.id)>c.capacity")!.n,0);
    assert.deepEqual(all("PRAGMA foreign_key_check"),[]);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells c WHERE (SELECT count(*) FROM members m WHERE m.cellId=c.id)>c.capacity")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells c JOIN members m ON m.id=c.leaderId WHERE m.cellId<>c.id OR m.roles NOT LIKE '%cell_leader%'")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM act_ministries a JOIN members m ON m.id=a.leaderId WHERE m.roles NOT LIKE '%ministry_leader%'")!.n,0);
    run("UPDATE members SET name='Edited demo' WHERE id='mock-v1-member-001'");
    run("UPDATE ebd_classes SET name='Edited class' WHERE id='mock-v1-ebd-class-001'");
    run("UPDATE cell_networks SET name='Edited network' WHERE id='mock-v1-network-001'");
    run("DELETE FROM cell_network_coordinators WHERE memberId='mock-v1-member-352'");
    run("UPDATE cells SET coLeaderId=NULL,networkId=NULL WHERE id='mock-v1-cell-002'");
    run("UPDATE members SET roles='[\"member_common\"]' WHERE id='mock-v1-member-351'");
    assert.deepEqual(seedDemo(),{members:0,cells:0,ministries:0,volunteers:0,ebdClasses:0,ebdEnrollments:0,networks:0,coordinators:0,cellCoLeaders:0});
    assert.equal(one<{name:string}>("SELECT name FROM cell_networks WHERE id='mock-v1-network-001'")!.name,"Edited network");
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cell_network_coordinators WHERE memberId='mock-v1-member-352'")!.n,0);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM cells WHERE id='mock-v1-cell-002' AND coLeaderId IS NULL AND networkId IS NULL")!.n,1);
    assert.equal(one<{roles:string}>("SELECT roles FROM members WHERE id='mock-v1-member-351'")!.roles,'["member_common"]');
    assert.equal(one<{name:string}>("SELECT name FROM ebd_classes WHERE id='mock-v1-ebd-class-001'")!.name,"Edited class");
    assert.equal(one<{name:string}>("SELECT name FROM members WHERE id='mock-v1-member-001'")!.name,"Edited demo");
    assert.equal(one<{name:string}>("SELECT name FROM members WHERE id='existing'")!.name,"Existing");
  } finally {
    closeDatabase();
    if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;
  }
});

test("hierarchy upgrade extends an existing demo dataset without resetting its edits",()=>{
  closeDatabase();
  const original=process.env.COMMUNITY_DB_PATH;
  process.env.COMMUNITY_DB_PATH=":memory:";
  try {
    seedDemo();
    // Reproduce the previous fixture version while keeping its existing people,
    // memberships, primary leaders and manually edited cell details.
    run("DELETE FROM demo_seed_versions WHERE version='cell-hierarchy-v3'");
    run("UPDATE cells SET coLeaderId=NULL,networkId=NULL");
    run("DELETE FROM cell_network_coordinators");
    run("DELETE FROM cell_networks");
    run("UPDATE members SET roles='[\"member_common\"]' WHERE id>='mock-v1-member-301' AND id<='mock-v1-member-400'");
    run("UPDATE cells SET name='Existing edited cell' WHERE id='mock-v1-cell-001'");
    run("UPDATE cells SET leaderId='mock-v1-member-302' WHERE id='mock-v1-cell-002'");
    run("UPDATE members SET roles='[\"member_common\",\"cell_leader\"]' WHERE id='mock-v1-member-302'");
    run("UPDATE members SET name='Existing edited person' WHERE id='mock-v1-member-351'");
    assert.deepEqual(seedDemo(),{members:0,cells:0,ministries:0,volunteers:0,ebdClasses:0,ebdEnrollments:0,networks:3,coordinators:6,cellCoLeaders:23});
    assert.deepEqual({...one<{leaderId:string;coLeaderId:string|null}>("SELECT leaderId,coLeaderId FROM cells WHERE id='mock-v1-cell-002'")},{leaderId:"mock-v1-member-302",coLeaderId:null});
    assert.equal(one<{name:string}>("SELECT name FROM cells WHERE id='mock-v1-cell-001'")!.name,"Existing edited cell");
    assert.equal(one<{name:string}>("SELECT name FROM members WHERE id='mock-v1-member-351'")!.name,"Existing edited person");
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ministry_volunteers")!.n,400);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM ebd_enrollments")!.n,395);
    assert.equal(one<{n:number}>("SELECT count(*) n FROM members WHERE passwordHash IS NOT NULL")!.n,0);
    assert.deepEqual(all("PRAGMA foreign_key_check"),[]);
  } finally {
    closeDatabase();
    if(original===undefined)delete process.env.COMMUNITY_DB_PATH;else process.env.COMMUNITY_DB_PATH=original;
  }
});
