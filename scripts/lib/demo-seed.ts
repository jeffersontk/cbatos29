import { all, one, run, transaction } from "../../src/lib/server/db";

const firstNames = ["Ana","Bruno","Carla","Daniel","Elisa","Felipe","Gabriela","Henrique","Isabela","João","Juliana","Lucas","Mariana","Nicolas","Olívia","Pedro","Rafaela","Samuel","Talita","Vinícius"];
const surnames = ["Almeida","Barbosa","Cardoso","Dias","Esteves","Ferreira","Gomes","Henriques","Lima","Martins","Nascimento","Oliveira","Pereira","Queiroz","Ribeiro","Santos","Teixeira","Vieira","Costa","Rocha"];
const neighborhoods = ["Campo Grande","Inhoaíba","Cosmos","Santíssimo","Senador Vasconcelos","Bangu","Santa Cruz","Paciência","Guaratiba","Realengo"];
const ministryNames = ["Louvor","Recepção","Infantil","Jovens","Intercessão","Ação social","Comunicação","Diaconia"];
const days = ["Terça","Quarta","Quinta","Sexta","Sábado"];
const id = (kind:string,index:number) => `mock-v1-${kind}-${String(index+1).padStart(3,"0")}`;

/** Local, deterministic fixture set. Existing rows are never reset on reruns. */
export function seedDemo() {
  if(process.env.NODE_ENV === "production") throw new Error("O seed fictício só pode ser executado em ambiente de desenvolvimento ou teste.");
  return transaction(()=>{
    const created={members:0,cells:0,ministries:0,volunteers:0,ebdClasses:0,ebdEnrollments:0,networks:0,coordinators:0,cellCoLeaders:0};
    const newMembers = new Set<string>();
    // Members precede cells because cells reference their leaders; links come last.
    for(let index=0;index<400;index++) {
      const roles=["member_common",...(index<30?["cell_leader"]:[]),...(index>=30&&index<38?["ministry_leader"]:[])];
      const ministry=index>=30&&index<38?index-30:index%8;
      const status=index%20===19?"Em cuidado":index%10===8?"Em integracao":"Ativo";
      const birthday=`${1970+index%36}-${String(1+index%12).padStart(2,"0")}-${String(1+index%28).padStart(2,"0")}`;
      const inserted=Number(run(`INSERT INTO members
        (id,name,email,source,roles,neighborhood,status,journeyStep,joinedAt,ministries,birthday,approved,churchMember)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
        id("member",index),`${firstNames[index%20]} ${surnames[Math.floor(index/20)]}`,
        `membro${String(index+1).padStart(3,"0")}@demo.example.test`,"imported",JSON.stringify(roles),neighborhoods[index%10],status,
        status==="Em integracao"?"Integração":"Participação na comunidade",`${2020+index%6}-${String(1+index%12).padStart(2,"0")}-01`,
        JSON.stringify([ministryNames[ministry]]),birthday,1,index>=38&&index%10===8?0:1).changes);
      created.members+=inserted;
      if(inserted)newMembers.add(id("member",index));
    }
    for(let index=0;index<30;index++) {
      created.cells+=Number(run(`INSERT INTO cells(id,name,neighborhood,leaderId,schedule,focus,capacity)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,id("cell",index),
        `Célula Demo ${String(index+1).padStart(2,"0")} · ${neighborhoods[index%10]}`,
        neighborhoods[index%10],id("member",index),`${days[index%5]} às ${index%2?"19h30":"20h"}`,
        ["Famílias","Jovens adultos","Comunhão e estudo bíblico"][index%3],20).changes);
    }
    for(let index=0;index<8;index++) {
      created.ministries+=Number(run(`INSERT INTO act_ministries(id,name,description,leaderId,openRoles)
        VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,id("ministry",index),ministryNames[index],
        `Ministério fictício de ${ministryNames[index].toLowerCase()} para testes da plataforma.`,id("member",30+index),JSON.stringify(["Voluntário"])).changes);
    }
    // Only freshly unlinked fixtures are assigned; manual transfers survive a rerun.
    for(let index=0;index<400;index++) {
      if(newMembers.has(id("member",index)))run("UPDATE members SET cellId=? WHERE id=?",id("cell",index%30),id("member",index));
      if(index<400) {
        const ministry=index>=30&&index<38?index-30:index%8;
        created.volunteers+=Number(run(`INSERT INTO ministry_volunteers(id,ministryId,memberId,role,active)
          VALUES(?,?,?,?,1) ON CONFLICT DO NOTHING`,id("volunteer",index),id("ministry",ministry),id("member",index),index>=30&&index<38?"Liderança":"Voluntário").changes);
      }
    }
    const classes=["Primeiros passos na fé","Fundamentos da fé cristã","Panorama do Antigo Testamento","A vida e os ensinos de Jesus","Discipulado e vida cristã"];
    for(let index=0;index<classes.length;index++) {
      const classId=id("ebd-class",index);
      // Existing classes and their enrollments may have been edited during testing.
      if(one("SELECT id FROM ebd_classes WHERE id=?",classId))continue;
      const teacherId=id("member",38+index);
      if(!one("SELECT id FROM members WHERE id=? AND approved=1 AND archived=0",teacherId)) {
        throw new Error("Professor fictício indisponível. Nenhum dado do seed foi alterado.");
      }
      run(`UPDATE members SET roles=json_insert(roles,'$[#]','ebd_teacher') WHERE id=?
        AND NOT EXISTS (SELECT 1 FROM json_each(members.roles) WHERE value='ebd_teacher')`,teacherId);
      created.ebdClasses+=Number(run(`INSERT INTO ebd_classes(id,name,description,teacherId,capacity,room,visibility)
        VALUES(?,?,?,?,?,?,?)`,classId,classes[index],"Turma fictícia para teste da EBD. Encontros aos domingos, às 9h30.",teacherId,30,`Sala ${index+1}`,"members").changes);
      for(let student=0;student<20;student++) {
        const memberId=id("member",100+index*20+student);
        if(!one("SELECT id FROM members WHERE id=? AND approved=1 AND archived=0",memberId))continue;
        created.ebdEnrollments+=Number(run("INSERT INTO ebd_enrollments(id,classId,memberId,status) VALUES(?,?,?,'active')",
          id("ebd-enrollment",index*20+student),classId,memberId).changes);
        run("UPDATE members SET ebdClass=? WHERE id=? AND ebdClass=''",classes[index],memberId);
      }
    }
    run("CREATE TABLE IF NOT EXISTS demo_seed_versions(version TEXT PRIMARY KEY)");
    if(!one("SELECT version FROM demo_seed_versions WHERE version='full-memberships-v2'")) {
      // One-time completion of the earlier, smaller fixture set; later manual edits survive.
      for(let index=0;index<400;index++) {
        const ministry=index>=30&&index<38?index-30:index%8;
        run("UPDATE members SET ministries=? WHERE id=? AND ministries='[]'",JSON.stringify([ministryNames[ministry]]),id("member",index));
      }
      const students=all<{id:string}>(`SELECT m.id FROM members m WHERE m.id GLOB 'mock-v1-member-*'
        AND m.approved=1 AND m.archived=0 AND NOT EXISTS (SELECT 1 FROM ebd_classes c WHERE c.teacherId=m.id)
        AND NOT EXISTS (SELECT 1 FROM ebd_enrollments e WHERE e.memberId=m.id) ORDER BY m.id`);
      let next=0;
      for(let index=0;index<classes.length;index++) {
        const classId=id("ebd-class",index);
        run("UPDATE ebd_classes SET capacity=max(capacity,100) WHERE id=?",classId);
        const group=one<{name:string;archived:number}>("SELECT name,archived FROM ebd_classes WHERE id=?",classId)!;
        if(group.archived)continue;
        const enrolled=one<{n:number}>("SELECT count(*) n FROM ebd_enrollments WHERE classId=? AND status='active'",classId)!.n;
        for(let count=enrolled;count<79 && next<students.length;count++) {
          const student=students[next++];
          created.ebdEnrollments+=Number(run("INSERT INTO ebd_enrollments(id,classId,memberId,status) VALUES(?,?,?,'active')",`mock-v2-enrollment-${student.id}`,classId,student.id).changes);
          run("UPDATE members SET ebdClass=? WHERE id=? AND ebdClass=''",group.name,student.id);
        }
      }
      run("INSERT INTO demo_seed_versions(version) VALUES('full-memberships-v2')");
    }
    if(!one("SELECT version FROM demo_seed_versions WHERE version='cell-hierarchy-v3'")) {
      // Upgrade fixture rows only once, so subsequent leadership edits survive.
      const addRole=(memberId:string,role:string)=> {
        if(!one("SELECT id FROM members WHERE id=? AND approved=1 AND archived=0",memberId)) {
          throw new Error("Liderança fictícia indisponível. Nenhum dado do seed foi alterado.");
        }
        run(`UPDATE members SET roles=json_insert(roles,'$[#]',?) WHERE id=?
          AND NOT EXISTS (SELECT 1 FROM json_each(members.roles) WHERE value=?)`,role,memberId,role);
      };
      addRole(id("member",350),"cells_general_leader");
      const networks=[{name:"Rede Azul",color:"blue"},{name:"Rede Amarela",color:"yellow"},{name:"Rede Vermelha",color:"red"}];
      for(let index=0;index<networks.length;index++) {
        const network=networks[index];
        const networkId=id("network",index);
        created.networks+=Number(run("INSERT INTO cell_networks(id,name,color) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",networkId,network.name,network.color).changes);
        for(let pair=0;pair<2;pair++) {
          const memberId=id("member",351+index*2+pair);
          addRole(memberId,"network_coordinator");
          created.coordinators+=Number(run("INSERT INTO cell_network_coordinators(networkId,memberId) VALUES(?,?) ON CONFLICT DO NOTHING",networkId,memberId).changes);
        }
      }
      for(let index=0;index<30;index++) {
        const cellId=id("cell",index);
        run("UPDATE cells SET networkId=? WHERE id=? AND networkId IS NULL",id("network",Math.floor(index/10)),cellId);
        if(index%5===0)continue;
        const cell=one<{leaderId:string|null;coLeaderId:string|null}>("SELECT leaderId,coLeaderId FROM cells WHERE id=?",cellId);
        if(!cell || cell.coLeaderId)continue;
        // These fixtures already belong to the matching cell (300 + i modulo 30).
        const memberId=id("member",300+index);
        if(cell.leaderId===memberId)continue;
        addRole(memberId,"cell_leader");
        created.cellCoLeaders+=Number(run("UPDATE cells SET coLeaderId=? WHERE id=? AND coLeaderId IS NULL",memberId,cellId).changes);
      }
      run("INSERT INTO demo_seed_versions(version) VALUES('cell-hierarchy-v3')");
    }
    return created;
  });
}
