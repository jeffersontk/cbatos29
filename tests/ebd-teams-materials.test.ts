import assert from 'node:assert/strict';
import {beforeEach,afterEach,test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {closeDatabase,run,database} from '../src/lib/server/db';
import {executeActivityAction as act,getActivitySnapshot as view,uploadMaterial,downloadMaterial} from '../src/lib/server/activities';
import {executeCommunityAction} from '../src/lib/server/community';
import type {AppSession,AppUserRole} from '../src/lib/auth/session';
import EbdHome from '../src/components/member/EbdHome';
import EbdMaterials from '../src/components/member/EbdMaterials';
import {sundayEbdLessons} from '../src/lib/activities/ebd-checkin';

let dir:string,admin:AppSession,lead:AppSession,co:AppSession,foreign:AppSession,student:AppSession;
function member(id:string,roles:AppUserRole[]):AppSession {run('INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)',id,id,id+'@test.test',JSON.stringify(roles));return{memberId:id,name:id,email:id+'@test.test',roles,source:'signup'};}
beforeEach(()=>{dir=mkdtempSync(join(tmpdir(),'ebd-teams-'));process.env.COMMUNITY_DB_PATH=join(dir,'db.sqlite');process.env.ACTIVITY_MATERIALS_DIR=join(dir,'files');admin=member('admin',['admin']);lead=member('lead',['ebd_teacher']);co=member('co',['ebd_teacher','cell_leader']);foreign=member('foreign',['ebd_teacher']);student=member('student',['member_common']);});
afterEach(()=>{closeDatabase();rmSync(dir,{recursive:true,force:true});delete process.env.ACTIVITY_MATERIALS_DIR;});
function setup(){
  const group=act(admin,'class.save',{class:{name:'Equipe',teacherId:lead.memberId,teacherIds:[lead.memberId,co.memberId],capacity:20}}).data.classes.find(row=>row.name==='Equipe')!;
  const other=act(admin,'class.save',{class:{name:'Outra turma',teacherId:foreign.memberId,capacity:20}}).data.classes.find(row=>row.name==='Outra turma')!;
  const lesson=act(co,'lesson.save',{lesson:{classId:group.id,title:'Estudo',startAt:'2099-01-04T12:00:00Z',endAt:'2099-01-04T13:00:00Z'}}).data.lessons.find(row=>row.classId===group.id)!;
  return{group,other,lesson};
}

test('additional teachers manage only assigned classes, including lesson codes, enrollments and material access',()=>{
  const {group,other,lesson}=setup();
  act(co,'class.enroll',{classId:group.id,memberId:student.memberId});
  assert.equal(view(co).classes.find(row=>row.id===group.id)?.canManage,true);
  assert.equal(view(co).classes.find(row=>row.id===other.id)?.canManage,false);
  assert.match(view(co).lessons.find(row=>row.id===lesson.id)!.checkinCode!,/^\d{4}$/);
  assert.equal(view(co,'member').lessons.find(row=>row.id===lesson.id)?.checkinCode,undefined);
  assert.throws(()=>act(co,'class.enroll',{classId:other.id,memberId:student.memberId}),/permissão/);
  assert.throws(()=>act(foreign,'lesson.save',{lesson:{id:lesson.id,title:'Não autorizado'}}),/permissão/);
  assert.throws(()=>act(co,'class.save',{class:{id:group.id,teacherIds:[lead.memberId,co.memberId,foreign.memberId]}}),/permissão/);
  assert.throws(()=>executeCommunityAction(admin,'member.save',{member:{id:co.memberId,roles:['member_common']}}),/professor/);
  act(admin,'class.save',{class:{id:group.id,teacherIds:[lead.memberId]}});
  assert.equal(view(co).lessons.find(row=>row.id===lesson.id)?.checkinCode,undefined);
  assert.throws(()=>act(co,'lesson.save',{lesson:{id:lesson.id,title:'Removido'}}),/permissão/);
});

test('materials bind to a lesson of the same class and remain restricted after unenrollment or teacher removal',()=>{
  const {group,other,lesson}=setup();
  const file={name:'Estudo.pdf',type:'application/pdf',bytes:Buffer.from('%PDF-1.4\n%%EOF')};
  assert.throws(()=>uploadMaterial(co,other.id,file),/permissão/);
  assert.throws(()=>uploadMaterial(co,group.id,file,undefined,undefined,{lessonId:'missing'}));
  const otherLesson=act(foreign,'lesson.save',{lesson:{classId:other.id,title:'Outra',startAt:'2099-01-04T14:00:00Z',endAt:'2099-01-04T15:00:00Z'}}).data.lessons.find(row=>row.classId===other.id)!;
  assert.throws(()=>uploadMaterial(co,group.id,file,undefined,undefined,{lessonId:otherLesson.id}),/desta turma/);
  const material=uploadMaterial(co,group.id,file,undefined,undefined,{lessonId:lesson.id,description:'Leitura para o próximo encontro'}).data.materials[0];
  assert.equal(material.lessonId,lesson.id);
  assert.equal(material.description,'Leitura para o próximo encontro');
  assert.throws(()=>downloadMaterial(student,material.id));
  act(student,'class.enroll',{classId:group.id});
  assert.equal(downloadMaterial(student,material.id).mime,'application/pdf');
  assert.throws(()=>downloadMaterial(foreign,material.id));
  act(student,'class.unenroll',{classId:group.id});
  assert.throws(()=>downloadMaterial(student,material.id));
  act(admin,'class.save',{class:{id:group.id,teacherIds:[lead.memberId]}});
  assert.throws(()=>downloadMaterial(co,material.id));
});

test('upgrade preserves the original teacher and old materials in the general library',()=>{
  const {group}=setup();
  const material=uploadMaterial(lead,group.id,{name:'Leitura.txt',type:'text/plain',bytes:Buffer.from('Leitura')}).data.materials[0];
  database().exec('DROP TABLE ebd_class_teachers; ALTER TABLE ebd_materials DROP COLUMN lessonId; ALTER TABLE ebd_materials DROP COLUMN description; PRAGMA user_version=19');
  closeDatabase();
  assert.equal(view(lead).classes.find(row=>row.id===group.id)?.canManage,true);
  assert.equal(view(lead).materials.find(row=>row.id===material.id)?.lessonId,null);
});

test('home prioritizes own next lesson; library exposes preview/download and lesson metadata',()=>{
  const {group,lesson}=setup();
  act(student,'class.enroll',{classId:group.id});
  uploadMaterial(lead,group.id,{name:'Estudo.txt',type:'text/plain',bytes:Buffer.from('Texto')},undefined,undefined,{lessonId:lesson.id,description:'Leitura da semana'});
  const snapshot=view(student,'member');
  const home=renderToStaticMarkup(createElement(EbdHome,{initialData:snapshot,session:student}));
  assert.match(home,/Sua próxima aula/);assert.match(home,/Minhas turmas/);assert.match(home,new RegExp('/portal/ebd/'+group.id));
  const library=renderToStaticMarkup(createElement(EbdMaterials,{data:snapshot,classId:group.id}));
  assert.match(library,/Leitura da semana/);assert.match(library,/preview=1/);assert.match(library,/Baixar/);
  assert.equal(sundayEbdLessons(view(co),co.memberId!,false,true,Date.parse(lesson.startAt)+60000).some(row=>row.id===lesson.id),true);
});
