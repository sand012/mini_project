import test from 'node:test';
import assert from 'node:assert/strict';
import { preset } from '../src/booking.js';
import { StaffManager, ROOMS, stamp, validateBackup } from '../src/staff.js';
const room=ROOMS[0],date='2026-09-15';
const now=time=>({date,time});
const fields=(start='09:00',end='10:00',cleanup=10)=>({room,date,group:'Nhóm học',studentId:'22110452',start,end,cleanup,note:'Máy chiếu'});
function scenario(){return new StaffManager({[`${room}|${date}`]:preset(date,'sept15').records});}

test('staff: only one room can be booked',()=>{const m=new StaffManager();assert.throws(()=>m.create({...fields(),room:'Seminar Room B'},now('08:00')));assert.equal(m.all().length,0);});
test('staff: direct booking confirms and rejects overlaps without creating extra requests',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));assert.equal(a.status,'CONFIRMED');
 assert.throws(()=>m.create(fields('10:00','10:30',0),now('08:00')));assert.equal(m.all().length,1);
 assert.equal(m.create(fields('10:10','11:00',0),now('08:00')).status,'CONFIRMED');
});
test('staff: approval of September move replaces A and confirms B',()=>{
 const m=scenario(),rows=m.records(room,date);m.approve(rows[1].id,now('09:30'));
 assert.deepEqual(rows.map(r=>r.status),['REPLACED','CONFIRMED','CONFIRMED']);
 assert.equal(m.roomState(room,now('09:30')).status,'FREE');
 assert.equal(m.roomState(room,now('10:00')).record.group,'Group B');
});
test('staff: rejecting September move leaves A and B conflict intact',()=>{
 const m=scenario(),rows=m.records(room,date);m.cancel(rows[1].id,'Không đồng ý đổi lịch',now('09:30'));
 assert.deepEqual(rows.map(r=>r.status),['CONFIRMED','REJECTED','CONFLICT']);
 assert.equal(m.roomState(room,now('10:05')).status,'RESERVED_BUFFER');
});
test('staff: cancellation requires a reason and retains records and history',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));assert.throws(()=>m.cancel(a.id,' ',now('08:10')));assert.equal(a.status,'CONFIRMED');
 m.cancel(a.id,'Nhóm báo nghỉ',now('08:10'));assert.equal(a.status,'CANCELLED');assert.equal(a.cancelReason,'Nhóm báo nghỉ');assert.equal(a.history.length,2);
});
test('staff: check-in only during the scheduled date and time',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));
 assert.throws(()=>m.checkIn(a.id,now('08:59')));assert.throws(()=>m.checkIn(a.id,now('10:00')));
 assert.throws(()=>m.checkIn(a.id,{date:'2026-09-16',time:'09:00'}));
 m.checkIn(a.id,now('09:00'));assert.equal(a.status,'ACTIVE');assert.equal(a.actualStartAt,stamp(date,'09:00'));
});
test('staff: overdue group stays active and blocks a new booking until checkout',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));m.checkIn(a.id,now('09:00'));
 assert.equal(m.roomState(room,now('10:30')).status,'ACTIVE');assert.equal(m.roomState(room,now('10:30')).overdue,true);
 assert.throws(()=>m.create(fields('10:30','11:00',0),now('10:30')));
});
test('staff: early checkout releases the unused portion after cleanup confirmation',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));m.checkIn(a.id,now('09:00'));m.checkOut(a.id,now('09:20'));
 assert.equal(a.status,'CLEANING');assert.equal(a.actualReadyAt,stamp(date,'09:30'));
 assert.throws(()=>m.finishCleaning(a.id,now('09:29')));m.finishCleaning(a.id,now('09:30'));assert.equal(a.status,'COMPLETED');
 assert.equal(m.create(fields('09:30','10:00',0),now('09:30')).status,'CONFIRMED');
});
test('staff: adjacent booking cannot check in while previous group is still present or cleaning',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00')),b=m.create(fields('10:10','11:00',0),now('08:00'));
 m.checkIn(a.id,now('09:00'));assert.throws(()=>m.checkIn(b.id,now('10:10')));
 m.checkOut(a.id,now('10:10'));assert.throws(()=>m.checkIn(b.id,now('10:20')));
 m.finishCleaning(a.id,now('10:20'));m.checkIn(b.id,now('10:20'));assert.equal(b.status,'ACTIVE');
});
test('staff: cleanup does not disappear automatically when its minimum time has elapsed',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));m.checkIn(a.id,now('09:00'));m.checkOut(a.id,now('10:00'));
 assert.equal(m.roomState(room,now('10:30')).status,'CLEANING');assert.throws(()=>m.create(fields('10:30','11:00',0),now('10:30')));
 m.finishCleaning(a.id,now('10:30'));assert.equal(m.roomState(room,now('10:30')).status,'FREE');
});
test('staff: zero cleanup completes immediately and duplicate actions fail',()=>{
 const m=new StaffManager(),a=m.create(fields('09:00','10:00',0),now('08:00'));m.checkIn(a.id,now('09:00'));assert.throws(()=>m.cancel(a.id,'Hủy',now('09:10')));
 m.checkOut(a.id,now('09:20'));assert.equal(a.status,'COMPLETED');assert.throws(()=>m.checkOut(a.id,now('09:20')));assert.throws(()=>m.checkIn(a.id,now('09:30')));
});
test('staff: overnight unresolved occupation remains visible and can be checked out next day',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));m.checkIn(a.id,now('09:00'));
 const next={date:'2026-09-16',time:'08:00'};assert.equal(m.roomState(room,next).status,'ACTIVE');
 assert.throws(()=>m.create({...fields('08:00','09:00'),date:next.date},next));
 m.checkOut(a.id,next);m.finishCleaning(a.id,{...next,time:'08:10'});assert.equal(m.roomState(room,{...next,time:'08:10'}).status,'FREE');
});
test('staff: operating days, opening boundaries, buffer closing boundary and past booking validation',()=>{
 const m=new StaffManager();assert.throws(()=>m.create({...fields(),date:'2026-09-20'},now('08:00')));
 assert.throws(()=>m.create(fields('06:59','08:00',0),now('06:00')));assert.throws(()=>m.create(fields('16:00','17:00',10),now('08:00')));
 assert.throws(()=>m.create(fields('08:00','09:00',0),now('09:00')));
 assert.equal(m.create(fields('16:00','16:50',10),now('08:00')).status,'CONFIRMED');
});
test('staff: backups preserve legacy records and actual lifecycle data',()=>{
 const m=scenario();assert.doesNotThrow(()=>validateBackup(m.contexts));
 const a=m.records(room,date)[0];m.checkIn(a.id,now('09:30'));assert.doesNotThrow(()=>validateBackup(m.contexts));m.checkOut(a.id,now('10:00'));assert.doesNotThrow(()=>validateBackup(m.contexts));
 const copy=structuredClone(m.contexts);copy[`${room}|${date}`][0].actualReadyAt=0;assert.throws(()=>validateBackup(copy));
});
test('staff: backup rejects duplicate IDs, overlapping confirmations and broken pending links',()=>{
 const m=scenario(),copy=structuredClone(m.contexts),rows=copy[`${room}|${date}`];rows.push({...rows[0]});assert.throws(()=>validateBackup(copy));
 const broken=structuredClone(m.contexts);broken[`${room}|${date}`][1].linkedBookingId='missing';assert.throws(()=>validateBackup(broken));
 const conflict=structuredClone(m.contexts);conflict[`${room}|${date}`][2].status='CONFIRMED';assert.throws(()=>validateBackup(conflict));
});

test('staff: backup rejects impossible lifecycle timestamps and incomplete completions',()=>{
 const m=new StaffManager(),a=m.create(fields(),now('08:00'));m.checkIn(a.id,now('09:00'));m.checkOut(a.id,now('09:20'));m.finishCleaning(a.id,now('09:30'));
 assert.doesNotThrow(()=>validateBackup(m.contexts));
 for(const change of [
   {actualStartAt:stamp(date,'08:59')}, {actualEndAt:stamp(date,'08:59')},
   {actualReadyAt:stamp(date,'09:21')}, {cleanedAt:stamp(date,'09:29')},
   {actualEndAt:undefined}, {cleanedAt:undefined}, {status:'ACTIVE'},
   {history:[{action:'Check out',at:1e20}]},
 ]){
   const copy=structuredClone(m.contexts);Object.assign(copy[`${room}|${date}`][0],change);
   assert.throws(()=>validateBackup(copy));
 }
});

test('staff: backup rejects duplicate pending moves for one original',()=>{
 const m=scenario(),copy=structuredClone(m.contexts),rows=copy[`${room}|${date}`];
 rows.push({...rows[1],id:'another-move'});assert.throws(()=>validateBackup(copy),/multiple pending moves/);
});
