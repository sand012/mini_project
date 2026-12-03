import { validate, minutes, validDate, isSunday } from './booking.js';

export const ROOMS = ['Group Study Room 1'];
const LEGACY_ROOMS = [...ROOMS, 'Seminar Room B', 'Media Project Room'];
export const LABELS = {CONFIRMED:'Confirmed', ACTIVE:'In use', CLEANING:'Cleaning', COMPLETED:'Completed', CANCELLED:'Cancelled', REPLACED:'Replaced', PENDING:'Pending', CONFLICT:'Conflict', REJECTED:'Declined'};
export const stamp = (date, time) => Date.parse(`${date}T${time}:00+07:00`);
export function localClock(value = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(value).map(p=>[p.type,p.value]));
  return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};
}
const waiting = r => ['PENDING','CONFLICT'].includes(r.status);
const blocking = r => ['CONFIRMED','ACTIVE','CLEANING'].includes(r.status);
const intersect = (a,b) => a[0]<b[1] && b[0]<a[1];
export function displayInstant(value) {return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'short',hourCycle:'h23'}).format(new Date(value));}
export function plannedSpan(date,r) {return [stamp(date,r.start),stamp(date,r.end)+r.cleanup*60000];}
export function busySpan(date,r,now) {
  const span=plannedSpan(date,r), at=stamp(now.date,now.time);
  if(r.status==='ACTIVE') return [r.actualStartAt || span[0],Math.max(span[1],at+60000+r.cleanup*60000)];
  if(r.status==='CLEANING') return [r.actualEndAt || span[0],Math.max(r.actualReadyAt,at+60000)];
  return span;
}
function validateInput(data) {
  if(!ROOMS.includes(data.room))throw new Error('Select the study room.');
  if(!data.group?.trim()||!data.studentId?.trim())throw new Error('Enter the group name and representative student ID.');
  try {validate(data.date,data.start,data.end,data.cleanup);}catch(e){
    if(!validDate(data.date))throw new Error('Select a valid booking date.');
    if(isSunday(data.date))throw new Error('The room is closed on Sunday. Select Monday–Saturday.');
    if(!Number.isInteger(data.cleanup)||data.cleanup<0)throw new Error('Cleanup must be a non-negative whole number of minutes.');
    if(minutes(data.start)<420||minutes(data.end)<=minutes(data.start))throw new Error('Start at or after 07:00 and end after the start time.');
    throw new Error('The booking and cleanup must finish by 17:00.');
  }
}

export class StaffManager {
  constructor(contexts={}) {this.contexts=structuredClone(contexts);}
  key(room,date) {return `${room}|${date}`;}
  records(room,date) {return this.contexts[this.key(room,date)]||[];}
  all(room) {
    return Object.entries(this.contexts).flatMap(([key,records])=>{
      const [r,date]=key.split('|');return (!room||r===room)?records.map(record=>({room:r,date,record})):[];
    });
  }
  locate(id) {const found=this.all().find(x=>x.record.id===id);if(!found)throw new Error('Booking not found.');return found;}
  conflicts(data,now,ignore) {
    const span=plannedSpan(data.date,data);
    return this.all(data.room).filter(x=>x.record.id!==ignore&&blocking(x.record)&&intersect(span,busySpan(x.date,x.record,now)));
  }
  check(data,now,ignore) {
    validateInput(data);
    if(stamp(data.date,data.start)<stamp(now.date,now.time))throw new Error('Bookings cannot start before the selected processing time.');
    const hits=this.conflicts(data,now,ignore);
    if(hits.length)throw new Error(`Overlaps ${hits.map(x=>x.record.group).join(', ')}. Room occupied until ${displayInstant(Math.max(...hits.map(x=>busySpan(x.date,x.record,now)[1])))}; check out the previous group and confirm cleanup before using the room.`);
  }
  audit(r,action,now,note='') {(r.history ||= []).push({action,at:stamp(now.date,now.time),note});}
  create(data,now) {
    this.check(data,now);
    const {room,date,...fields}=data;
    const r={...fields,group:fields.group.trim(),studentId:fields.studentId.trim(),id:crypto.randomUUID(),status:'CONFIRMED',linkedBookingId:null,createdAt:stamp(now.date,now.time)};
    this.audit(r,'Booking created',now);
    (this.contexts[this.key(room,date)] ||= []).push(r);return r;
  }
  invalidateMoves(id,now) {
    for(const {record:r} of this.all())if(r.linkedBookingId===id&&waiting(r)){r.status='REJECTED';this.audit(r,'Previous move request closed',now);}
  }
  cancel(id,reason,now) {
    const {record:r}=this.locate(id);
    if(!['CONFIRMED','PENDING','CONFLICT'].includes(r.status))throw new Error('This booking cannot be cancelled. A group using the room must check out first.');
    if(!reason?.trim())throw new Error('Enter a cancellation reason.');
    r.status=waiting(r)?'REJECTED':'CANCELLED';r.cancelReason=reason.trim();this.audit(r,'Cancel / decline',now,reason.trim());
    this.invalidateMoves(id,now);this.recheck(now);
  }
  approve(id,now) {
    const {record:r,room,date}=this.locate(id);
    if(!waiting(r))throw new Error('This request has already been resolved.');
    const old=r.linkedBookingId?this.locate(r.linkedBookingId).record:null;
    if(old&&old.status!=='CONFIRMED')throw new Error('The original booking is no longer confirmed.');
    this.check({...r,room,date},now,old?.id);
    if(old){old.status='REPLACED';this.audit(old,'Move approved',now);}
    r.status='CONFIRMED';r.note='';this.audit(r,'Approve request',now);this.recheck(now);
  }
  checkIn(id,now) {
    const {record:r,room,date}=this.locate(id),at=stamp(now.date,now.time);
    if(r.status!=='CONFIRMED')throw new Error('Only a confirmed booking can check in.');
    if(date!==now.date||at<stamp(date,r.start)||at>=stamp(date,r.end))throw new Error('Check in only within the booking time on the selected date.');
    if(this.all(room).some(x=>x.record.id!==id&&['ACTIVE','CLEANING'].includes(x.record.status)))throw new Error('The previous group has not checked out, or cleanup has not been confirmed.');
    // A confirmed booking's cleanup interval is also respected on arrival.
    if(this.conflicts({...r,room,date},now,id).length)throw new Error('The room is not ready because of a previous booking or cleanup.');
    r.status='ACTIVE';r.actualStartAt=at;this.audit(r,'Check in',now);this.invalidateMoves(id,now);
  }
  checkOut(id,now) {
    const {record:r}=this.locate(id),at=stamp(now.date,now.time);
    if(r.status!=='ACTIVE')throw new Error('This group has not checked in or has already checked out.');
    if(at<r.actualStartAt)throw new Error('Checkout cannot be earlier than check-in.');
    r.actualEndAt=at;r.actualReadyAt=at+r.cleanup*60000;r.status=r.cleanup?'CLEANING':'COMPLETED';
    this.audit(r,'Check out',now);this.recheck(now);
  }
  finishCleaning(id,now) {
    const {record:r}=this.locate(id);
    if(r.status!=='CLEANING')throw new Error('The room is not awaiting cleanup.');
    if(stamp(now.date,now.time)<r.actualReadyAt)throw new Error(`The minimum cleanup time has not elapsed. Confirm from ${displayInstant(r.actualReadyAt)}.`);
    r.status='COMPLETED';r.cleanedAt=stamp(now.date,now.time);this.audit(r,'Confirm cleanup complete',now);this.recheck(now);
  }
  recheck(now) {
    for(const {room,date,record:r} of this.all())if(r.status==='CONFLICT'){
      try{this.check({...r,room,date},now);r.status='CONFIRMED';r.note='';this.audit(r,'Automatically confirmed after conflict cleared',now);}catch{/* Still blocked or already in the past: retain the request for staff. */}
    }
  }
  roomState(room,now) {
    const rows=this.all(room), physical=rows.find(x=>['ACTIVE','CLEANING'].includes(x.record.status));
    if(physical){const r=physical.record;return {...physical,status:r.status,overdue:r.status==='ACTIVE'?stamp(now.date,now.time)>=stamp(physical.date,r.end):stamp(now.date,now.time)>=r.actualReadyAt};}
    const at=minutes(now.time);
    if(isSunday(now.date)||at<420||at>=1020)return {status:'CLOSED'};
    const current=rows.find(x=>x.date===now.date&&x.record.status==='CONFIRMED'&&stamp(now.date,now.time)>=plannedSpan(x.date,x.record)[0]&&stamp(now.date,now.time)<plannedSpan(x.date,x.record)[1]);
    if(current)return {...current,status:at>=minutes(current.record.end)?'RESERVED_BUFFER':'RESERVED'};
    return {status:'FREE'};
  }
}

export function validateBackup(contexts) {
  if(!contexts||typeof contexts!=='object'||Array.isArray(contexts))throw new Error('Invalid schedule data.');
  const ids=new Set(), liveRooms=new Set();
  for(const [key,records] of Object.entries(contexts)){
    const parts=key.split('|'),[room,date]=parts;
    if(parts.length!==2||!LEGACY_ROOMS.includes(room)||!validDate(date)||!Array.isArray(records))throw new Error('Invalid room or date in backup.');
    for(const r of records){
      if(!r||typeof r.id!=='string'||!/^[a-zA-Z0-9-]+$/.test(r.id)||ids.has(r.id)||!Object.hasOwn(LABELS,r.status))throw new Error('Invalid booking ID or status.');
      validateInput({...r,room:ROOMS[0],date});ids.add(r.id);
      const validInstant = value => Number.isFinite(value) && Number.isFinite(new Date(value).getTime()) && value > 0;
      for(const field of ['actualStartAt','actualEndAt','actualReadyAt','cleanedAt'])if(r[field]!==undefined&&!validInstant(r[field]))throw new Error('Invalid actual time.');
      if(r.actualStartAt!==undefined&&(r.actualStartAt<stamp(date,r.start)||r.actualStartAt>=stamp(date,r.end)))throw new Error('Check-in must be within the booked interval.');
      if(r.actualEndAt!==undefined&&(!r.actualStartAt||r.actualEndAt<r.actualStartAt))throw new Error('Checkout must follow check-in.');
      if(r.actualReadyAt!==undefined&&(!r.actualEndAt||r.actualReadyAt!==r.actualEndAt+r.cleanup*60000))throw new Error('Invalid cleanup completion time.');
      if(r.cleanedAt!==undefined&&(!r.actualReadyAt||r.cleanedAt<r.actualReadyAt))throw new Error('Cleanup was confirmed before its minimum duration.');
      if(r.status==='ACTIVE'&&!r.actualStartAt)throw new Error('An active booking is missing its check-in time.');
      if(r.status==='ACTIVE'&&(r.actualEndAt!==undefined||r.actualReadyAt!==undefined||r.cleanedAt!==undefined))throw new Error('An active booking cannot already be checked out.');
      if(r.status==='CLEANING'&&(!r.actualStartAt||!r.actualEndAt||!r.actualReadyAt||r.actualEndAt<r.actualStartAt||r.actualReadyAt!==r.actualEndAt+r.cleanup*60000))throw new Error('Invalid cleanup data.');
      if(r.status==='CLEANING'&&r.cleanedAt!==undefined)throw new Error('Cleanup is already complete.');
      if(r.status==='COMPLETED'&&(!r.actualStartAt||!r.actualEndAt||!r.actualReadyAt||(r.cleanup>0&&!r.cleanedAt)))throw new Error('A completed booking is missing its checkout or cleanup data.');
      if(['ACTIVE','CLEANING'].includes(r.status)){if(liveRooms.has(room))throw new Error('A room cannot have multiple active groups or cleanup sessions.');liveRooms.add(room);}
      if(r.history!==undefined&&(!Array.isArray(r.history)||r.history.some(h=>!h||typeof h.action!=='string'||!validInstant(h.at))))throw new Error('Invalid activity history.');
    }
    const confirmed=records.filter(r=>['CONFIRMED','ACTIVE'].includes(r.status));
    for(let i=0;i<confirmed.length;i++)for(let j=i+1;j<confirmed.length;j++)if(intersect(plannedSpan(date,confirmed[i]),plannedSpan(date,confirmed[j])))throw new Error('Backup contains overlapping confirmed bookings.');
    for(const r of records)if(r.status==='PENDING'&&(!r.linkedBookingId||!records.some(b=>b.id===r.linkedBookingId&&b.status==='CONFIRMED')))throw new Error('A pending move is missing a valid original booking.');
    const pendingOriginals=new Set();
    for(const r of records.filter(r=>r.status==='PENDING')){
      if(pendingOriginals.has(r.linkedBookingId))throw new Error('A booking cannot have multiple pending moves.');
      pendingOriginals.add(r.linkedBookingId);
    }
  }
  return contexts;
}
