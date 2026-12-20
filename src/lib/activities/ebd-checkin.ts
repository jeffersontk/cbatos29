import {localFromIso} from './dates';
import type {ActivitySnapshot,EbdLesson} from './types';

export function ebdCheckinWindow(lesson:EbdLesson,now:number) {
  return !lesson.cancelled&&now>=Date.parse(lesson.startAt)-15*60000&&now<=Date.parse(lesson.endAt);
}
export function isEbdSunday(now:number) {
  if(!now)return false;
  const day=localFromIso(new Date(now).toISOString()).slice(0,10);
  return new Date(day+'T12:00:00Z').getUTCDay()===0;
}
export function sundayEbdLessons(data:ActivitySnapshot,memberId:string,admin:boolean,teacher:boolean,now:number) {
  if(!isEbdSunday(now))return [];
  const enrolled=new Set(data.enrollments.filter(row=>row.memberId===memberId&&row.status==='active').map(row=>row.classId));
  const classes=new Set(data.classes.filter(row=>!row.archived&&(admin||(teacher&&(row.teacherIds??[row.teacherId]).includes(memberId))||enrolled.has(row.id))).map(row=>row.id));
  return data.lessons.filter(lesson=>classes.has(lesson.classId)&&ebdCheckinWindow(lesson,now)).sort((a,b)=>a.startAt.localeCompare(b.startAt));
}
