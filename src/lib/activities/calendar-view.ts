import {localFromIso} from './dates';
import type {ActivityCalendarItem} from './types';

export function validMonth(value:string) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&Number(value.slice(0,4))>=1900&&Number(value.slice(0,4))<=2100; }
export function shiftMonth(month:string,delta:number) {
  const date=new Date(month+'-01T12:00:00Z'); date.setUTCMonth(date.getUTCMonth()+delta); return date.toISOString().slice(0,7);
}
export function monthDays(month:string) {
  const start=new Date(month+'-01T12:00:00Z');
  const length=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  return {offset:start.getUTCDay(),days:Array.from({length},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`)};
}
export function monthRange(month:string) {
  const {days}=monthDays(month); return {from:days[0],to:days[days.length-1]};
}
export function itemsOnDay(items:ActivityCalendarItem[],day:string) {
  return items.filter(item=>{
    const start=localFromIso(item.startAt).slice(0,10);
    // An interval ending exactly at midnight belongs to the previous day.
    const end=localFromIso(new Date(Math.max(Date.parse(item.startAt),Date.parse(item.endAt)-1)).toISOString()).slice(0,10);
    return start<=day&&end>=day;
  });
}
