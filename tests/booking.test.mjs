import test from 'node:test';
import assert from 'node:assert/strict';
import {Schedule,preset,overlap} from '../src/booking.js';
const date='2026-09-15';
const add=(s,start,end,cleanup=0,group='Test')=>s.add({group,studentId:'123',start,end,cleanup});
test('September scenario retains original and cleanup while move is pending',()=>{
 const s=preset(date,'sept15');assert.equal(s.ready('09:30'),'10:10');
 assert.deepEqual(s.records.map(b=>b.status),['CONFIRMED','PENDING','CONFLICT']);
 assert.equal(s.blockers('10:30','11:30').length,0);
});
test('approving move replaces original and automatically confirms Group B',()=>{
 const s=preset(date,'sept15');s.decide(s.records[1].id,true);
 assert.deepEqual(s.records.map(b=>b.status),['REPLACED','CONFIRMED','CONFIRMED']);
 assert.equal(s.ready('09:30'),'09:30');assert.equal(s.ready('10:00'),'11:40');
});
test('declining move leaves original and Group B conflict intact',()=>{
 const s=preset(date,'sept15');s.decide(s.records[1].id,false);
 assert.deepEqual(s.records.map(b=>b.status),['CONFIRMED','REJECTED','CONFLICT']);
 assert.equal(s.ready('09:30'),'10:10');
});
test('both occupied intervals include cleanup, with half-open boundaries',()=>{
 const s=new Schedule(date);add(s,'09:00','10:00',10);
 assert.equal(add(s,'08:30','09:00',5).status,'CONFLICT');
 assert.equal(add(s,'10:10','10:30').status,'CONFIRMED');
 assert.equal(overlap([600,630],[630,660]),false);
});
test('no default mandatory gap',()=>{const s=new Schedule(date);add(s,'09:00','10:00');assert.equal(add(s,'10:00','10:30').status,'CONFIRMED');});
test('opening and closing boundaries including buffer',()=>{
 const s=new Schedule(date);add(s,'07:00','08:00');add(s,'16:00','16:50',10);
 for(const args of [['06:59','08:00',0],['16:00','17:00',10],['10:00','09:00',0],['10:00','11:00',-1],['','11:00',0],['25:00','26:00',0]])assert.throws(()=>add(s,...args));
 assert.equal(s.ready('06:00'),'08:00');assert.equal(s.ready('17:00'),null);
});
test('Sunday closed, Saturday open',()=>{
 const sun=new Schedule('2026-09-20');assert.throws(()=>add(sun,'09:00','10:00'));assert.equal(sun.ready('09:00'),null);
 assert.equal(add(new Schedule('2026-09-19'),'09:00','10:00').status,'CONFIRMED');
});
test('move preserves duration and cleanup; duplicate moves rejected',()=>{
 const s=new Schedule(date),a=add(s,'09:00','10:00',15),m=s.move(a.id,'11:00');assert.equal(m.end,'12:00');assert.equal(m.cleanup,15);assert.throws(()=>s.move(a.id,'12:00'));
});
test('blocked move cannot be approved and cannot change original',()=>{
 const s=new Schedule(date),a=add(s,'09:00','10:00');add(s,'11:00','12:00');const m=s.move(a.id,'11:00');assert.throws(()=>s.decide(m.id,true));assert.equal(a.status,'CONFIRMED');assert.equal(m.status,'PENDING');
});
test('recheck serves conflicting requests in arrival order',()=>{
 const s=new Schedule(date),a=add(s,'09:00','11:00'),b=add(s,'09:00','10:00'),c=add(s,'09:30','10:30');s.release(a.id);assert.equal(b.status,'CONFIRMED');assert.equal(c.status,'CONFLICT');
});
test('release rejects dependent moves and preserves history',()=>{
 const s=preset(date,'sept15');s.release(s.records[0].id);assert.deepEqual(s.records.map(b=>b.status),['CANCELLED','REJECTED','CONFIRMED']);
});
test('restoring schedule does not alias stored records',()=>{
 const s=preset(date,'sept15'),copy=new Schedule(date,s.records);copy.decide(copy.records[1].id,true);assert.equal(s.records[0].status,'CONFIRMED');
});
test('late moves and invalid dates rejected',()=>{
 const s=new Schedule(date),a=add(s,'09:00','10:00',10);assert.throws(()=>s.move(a.id,'16:00'));assert.throws(()=>add(new Schedule('2026-02-30'),'09:00','10:00'));
});
