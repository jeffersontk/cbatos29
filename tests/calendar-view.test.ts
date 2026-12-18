import assert from 'node:assert/strict';
import test from 'node:test';
import {itemsOnDay,monthDays,monthRange,shiftMonth,validMonth} from '../src/lib/activities/calendar-view';
import type {ActivityCalendarItem} from '../src/lib/activities/types';

test('calendar navigates year boundaries and includes leap days',()=>{
  assert.equal(shiftMonth('2026-12',1),'2027-01');
  assert.equal(shiftMonth('2026-01',-1),'2025-12');
  assert.equal(monthDays('2028-02').days.length,29);
  assert.equal(monthDays('2026-02').days.length,28);
  assert.equal(monthDays('2026-11').offset,0);
  assert.deepEqual(monthRange('2028-02'),{from:'2028-02-01',to:'2028-02-29'});
  assert.equal(validMonth('2026-13'),false);
  assert.equal(validMonth('invalid'),false);
});

test('day selection uses São Paulo dates and excludes a midnight ending from the following day',()=>{
  const item:ActivityCalendarItem={id:'a',sourceId:'a',title:'Encontro',details:'',source:'manual',category:'Culto',visibility:'public',startAt:'2026-12-19T01:00:00Z',endAt:'2026-12-19T03:00:00Z'};
  assert.equal(itemsOnDay([item],'2026-12-18').length,1);
  assert.equal(itemsOnDay([item],'2026-12-19').length,0);
  const multi={...item,endAt:'2026-12-20T04:00:00Z'};
  assert.equal(itemsOnDay([multi],'2026-12-19').length,1);
  assert.equal(itemsOnDay([multi],'2026-12-20').length,1);
});
