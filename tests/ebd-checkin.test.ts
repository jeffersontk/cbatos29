import assert from 'node:assert/strict';
import {beforeEach,afterEach,test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {closeDatabase,run,one,database} from '../src/lib/server/db';
import {executeActivityAction as act,getActivitySnapshot as view,getPublicActivitySnapshot} from '../src/lib/server/activities';
import {isEbdSunday,sundayEbdLessons} from '../src/lib/activities/ebd-checkin';
import {SundayEbdContent} from '../src/components/member/SundayEbdHighlight';
import type {AppSession,AppUserRole} from '../src/lib/auth/session';

let folder:string,admin:AppSession,teacher:AppSession,student:AppSession,other:AppSession;
const realNow=Date.now;
const now=Date.parse('2026-12-20T12:10:00Z');
function account(id:string,roles:AppUserRole[]):AppSession {
  run('INSERT INTO members(id,name,email,roles,approved) VALUES(?,?,?,?,1)',id,id,id+'@example.test',JSON.stringify(roles));
  return {memberId:id,name:id,email:id+'@example.test',roles,source:'signup'};
}
beforeEach(()=>{folder=mkdtempSync(join(tmpdir(),'ebd-checkin-'));process.env.COMMUNITY_DB_PATH=join(folder,'db.sqlite');Date.now=()=>now;admin=account('admin',['admin']);teacher=account('teacher',['ebd_teacher','ministry_leader']);student=account('student',['member_common']);other=account('other',['ebd_teacher']);});
afterEach(()=>{Date.now=realNow;closeDatabase();rmSync(folder,{recursive:true,force:true});});
function setup() {
  const group=act(admin,'class.save',{class:{name:'Turma de domingo',teacherId:teacher.memberId,capacity:20}}).data.classes[0];
  act(student,'class.enroll',{classId:group.id});
  const lesson=act(teacher,'lesson.save',{lesson:{classId:group.id,title:'Aula de domingo',startAt:'2026-12-20T12:00:00Z',endAt:'2026-12-20T13:00:00Z'}}).data.lessons[0];
  return {group,lesson};
}

test('each lesson receives four digits, preserves its code on edits and never exposes stored codes to students',()=>{
  const {lesson}=setup();
  assert.match(lesson.checkinCode!,/^\d{4}$/);
  assert.equal(lesson.checkinOpen,true);
  const edited=act(teacher,'lesson.save',{lesson:{id:lesson.id,title:'Tema atualizado'}}).data.lessons[0];
  assert.equal(edited.checkinCode,lesson.checkinCode);
  for(const data of [view(student,'member'),view(other),getPublicActivitySnapshot()]) {
    assert.equal(data.lessons.find(row=>row.id===lesson.id)?.checkinCode,undefined);
    assert.equal(data.lessons.some(row=>'attendanceCode' in row),false);
  }
});

test('check-in accepts leading zeroes once and enforces enrollment, cancellation and time on the server',()=>{
  const {group,lesson}=setup();
  run('UPDATE ebd_lessons SET attendanceCode=? WHERE id=?','0042',lesson.id);
  assert.throws(()=>act(other,'lesson.checkin',{lessonId:lesson.id,code:'0042'}),/Matrícula/);
  assert.throws(()=>act(student,'lesson.checkin',{lessonId:lesson.id,code:'42'}),/Código/);
  assert.equal(act(student,'lesson.checkin',{lessonId:lesson.id,code:'0042'},'member').data.attendance[0].present,true);
  assert.throws(()=>act(student,'lesson.checkin',{lessonId:lesson.id,code:'0042'}),/registrada/);
  assert.throws(()=>act(other,'lesson.save',{lesson:{id:lesson.id,checkinOpen:false}}),/permissão/);
  const another=act(teacher,'lesson.save',{lesson:{classId:group.id,title:'Outra aula',startAt:'2026-12-20T15:00:00Z',endAt:'2026-12-20T16:00:00Z'}}).data.lessons.find(row=>row.title==='Outra aula')!;
  assert.throws(()=>act(student,'lesson.checkin',{lessonId:another.id,code:another.checkinCode}),/fechada/);
});

test('failed attempts persist despite rollback and trigger an account limit',()=>{
  const {lesson}=setup();
  const wrong=lesson.checkinCode==='9999'?'0000':'9999';
  for(let i=0;i<6;i++)assert.throws(()=>act(student,'lesson.checkin',{lessonId:lesson.id,code:wrong}),/Código/);
  assert.throws(()=>act(student,'lesson.checkin',{lessonId:lesson.id,code:lesson.checkinCode}),/Muitas tentativas/);
  assert.equal(one<{count:number}>('SELECT count FROM rate_limits WHERE key=?','ebd-checkin-student')?.count,6);
  Date.now=()=>now+61000;
  assert.equal(act(student,'lesson.checkin',{lessonId:lesson.id,code:lesson.checkinCode}).data.attendance[0].present,true);
});

test('upgrade creates short codes for existing lessons without changing enrollment or attendance',()=>{
  const {lesson}=setup();
  act(student,'lesson.checkin',{lessonId:lesson.id,code:lesson.checkinCode});
  database().exec('DROP TABLE ebd_class_teachers; ALTER TABLE ebd_materials DROP COLUMN lessonId; ALTER TABLE ebd_materials DROP COLUMN description; ALTER TABLE ebd_lessons DROP COLUMN attendanceCode; PRAGMA user_version=18');
  closeDatabase();
  const result=view(teacher);
  assert.match(result.lessons.find(row=>row.id===lesson.id)!.checkinCode!,/^\d{4}$/);
  assert.equal(result.attendance.find(row=>row.lessonId===lesson.id)?.present,true);
  assert.equal(result.enrollments[0].status,'active');
});

test('Sunday highlight selects only own live classes in São Paulo and separates student input from teacher code',()=>{
  const {lesson}=setup();
  const studentData=view(student,'member'),teacherData=view(teacher);
  assert.equal(isEbdSunday(Date.parse('2026-12-21T01:00:00Z')),true);
  assert.equal(isEbdSunday(Date.parse('2026-12-20T01:00:00Z')),false);
  assert.equal(sundayEbdLessons(studentData,student.memberId!,false,false,now).length,1);
  assert.equal(sundayEbdLessons(teacherData,other.memberId!,false,true,now).length,0);
  assert.equal(sundayEbdLessons(studentData,student.memberId!,false,false,Date.parse('2026-12-20T11:44:59Z')).length,0);
  assert.equal(sundayEbdLessons(studentData,student.memberId!,false,false,Date.parse('2026-12-20T13:00:01Z')).length,0);
  const props={now,busy:false,checkin:async()=>true,toggle:()=>{}};
  const pupil=renderToStaticMarkup(createElement(SundayEbdContent,{...props,data:studentData,session:student}));
  assert.match(pupil,/É hora da EBD/);assert.match(pupil,/inputMode="numeric"/i);assert.match(pupil,/maxLength="4"/i);assert.doesNotMatch(pupil,/Código desta aula/);
  const leader=renderToStaticMarkup(createElement(SundayEbdContent,{...props,data:teacherData,session:teacher}));
  assert.match(leader,/Código desta aula/);assert.ok(leader.includes(lesson.checkinCode!));assert.match(leader,/Acompanhar chamada/);assert.doesNotMatch(leader,/name="code"/);
});
