import { randomUUID } from "node:crypto";
import { all,run,one } from "./db";
import { findMember,type Actor } from "./records";
import { choice,field,requireAccess,valid } from "./validation";

export function saveNetwork(actor:Actor,input:Record<string,unknown>) {
  requireAccess(actor.admin||actor.generalCellLeader);
  const id=input.id===undefined?randomUUID():field(input.id,"rede",true);
  const current=one<{name:string;color:string}>("SELECT * FROM cell_networks WHERE id=?",id);
  valid(input.id===undefined||current,"Rede não encontrada.");
  const name=field(input.name??current?.name,"nome da rede",true);
  const color=choice(input.color??current?.color,["blue","yellow","red"] as const,"a cor da rede");
  const previous=all<{memberId:string}>("SELECT memberId FROM cell_network_coordinators WHERE networkId=?",id).map(c=>c.memberId);
  const coordinators=input.coordinatorIds??previous;
  valid(Array.isArray(coordinators)&&coordinators.length<=2,"Selecione até duas contas coordenadoras.");
  const ids=coordinators.map(id=>field(id,"coordenador",true));
  valid(new Set(ids).size===ids.length,"Selecione coordenadores distintos.");
  for(const id of ids) {
    const person=findMember(id);
    valid(person.approved&&!person.archived&&person.roles.some(r=>r==="network_coordinator"||r==="admin"),"Selecione coordenadores ativos com o papel de coordenação de rede.");
  }
  valid(!one("SELECT id FROM cell_networks WHERE name=? AND id<>?",name,id),"Já existe uma rede com este nome.");
  run("INSERT INTO cell_networks(id,name,color) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,color=excluded.color",id,name,color);
  run("DELETE FROM cell_network_coordinators WHERE networkId=?",id);
  for(const memberId of ids)run("INSERT INTO cell_network_coordinators(networkId,memberId) VALUES(?,?)",id,memberId);
  return id;
}

