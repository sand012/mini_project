// Browser implementation of CT_Project/booking.py rules R1–R7.
export const OPEN = 420, CLOSE = 1020;
export const WAITING = ['PENDING', 'CONFLICT'];
export function minutes(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('Enter a valid time.');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
export const time = value => `${String(Math.floor(value / 60)).padStart(2,'0')}:${String(value % 60).padStart(2,'0')}`;
export const overlap = (a,b) => a[0] < b[1] && b[0] < a[1];
export const occupied = b => [minutes(b.start), minutes(b.end) + b.cleanup];
export function validDate(date) {
  const d = new Date(date + 'T12:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(+d) && d.toISOString().slice(0,10) === date;
}
export const isSunday = date => new Date(date + 'T12:00:00Z').getUTCDay() === 0;
export function validate(date,start,end,cleanup) {
  if (!validDate(date)) throw new Error('Select a valid date.');
  if (isSunday(date)) throw new Error('The room is closed on Sunday. Select Monday–Saturday.');
  const s=minutes(start), e=minutes(end);
  if (!Number.isInteger(cleanup) || cleanup < 0) throw new Error('Cleanup must be a non-negative whole number.');
  if (s < OPEN || e <= s) throw new Error('Bookings must start at or after 07:00 and end after they start.');
  if (e + cleanup > CLOSE) throw new Error('Booking and cleanup must finish by 17:00.');
}
export class Schedule {
  constructor(date, records=[]) { this.date=date; this.records=structuredClone(records); }
  get active() { return this.records.filter(b=>b.status==='CONFIRMED'); }
  get waiting() { return this.records.filter(b=>WAITING.includes(b.status)); }
  blockers(start,end,cleanup=0,ignore=null) {
    return this.active.filter(b=>b.id!==ignore && overlap([minutes(start),minutes(end)+cleanup],occupied(b)));
  }
  conflict(start,end,cleanup=0,ignore=null) {
    validate(this.date,start,end,cleanup);
    const hits=this.blockers(start,end,cleanup,ignore);
    return hits.length ? `Overlaps ${hits.map(b=>b.group).join(', ')}; room busy until ${time(Math.max(...hits.map(b=>occupied(b)[1])))}.` : null;
  }
  add(data) {
    if (!data.group?.trim() || !data.studentId?.trim()) throw new Error('Enter a group name and student ID.');
    const reason=this.conflict(data.start,data.end,data.cleanup);
    const record={...data,group:data.group.trim(),studentId:data.studentId.trim(),id:crypto.randomUUID(),status:reason?'CONFLICT':'CONFIRMED',linkedBookingId:null,note:reason||''};
    this.records.push(record); return record;
  }
  move(id,start) {
    const old=this.active.find(b=>b.id===id);
    if (!old) throw new Error('Select a confirmed booking to reschedule.');
    if (this.waiting.some(b=>b.linkedBookingId===id)) throw new Error('This booking already has a pending move. Decide it first.');
    const end=time(minutes(start)+minutes(old.end)-minutes(old.start));
    validate(this.date,start,end,old.cleanup);
    const record={...old,id:crypto.randomUUID(),start,end,status:'PENDING',linkedBookingId:old.id,note:'Original booking stays in effect until approval.'};
    this.records.push(record); return record;
  }
  decide(id,approve) {
    const req=this.waiting.find(b=>b.id===id);
    if (!req) throw new Error('This request has already been resolved.');
    if (approve) {
      const old=req.linkedBookingId && this.active.find(b=>b.id===req.linkedBookingId);
      if (req.linkedBookingId && !old) throw new Error('The original booking is no longer confirmed.');
      const reason=this.conflict(req.start,req.end,req.cleanup,req.linkedBookingId);
      if (reason) throw new Error(reason);
      if (old) old.status='REPLACED';
      req.status='CONFIRMED'; req.note='';
    } else {req.status='REJECTED'; req.note='Declined by staff.';}
    this.recheck();
  }
  release(id) {
    const b=this.active.find(b=>b.id===id);
    if (!b) throw new Error('Booking is no longer in effect.');
    b.status='CANCELLED';
    for (const r of this.waiting.filter(r=>r.linkedBookingId===id)) {r.status='REJECTED';r.note='Original booking released.';}
    this.recheck();
  }
  recheck() {
    // Insertion order preserves the repository's first-request-first-served rule.
    for (const b of this.records.filter(b=>b.status==='CONFLICT')) {
      const reason=this.conflict(b.start,b.end,b.cleanup);
      b.note=reason||'';
      if (!reason) b.status='CONFIRMED';
    }
  }
  ready(now) {
    let x=Math.max(minutes(now),OPEN);
    if(isSunday(this.date) || x>=CLOSE) return null;
    let changed=true;
    while(changed) {changed=false;for(const b of this.active) {const [s,e]=occupied(b);if(s<=x&&x<e){x=e;changed=true;}}}
    return x<CLOSE?time(x):null;
  }
}
export function preset(date,name) {
  const s=new Schedule(date);
  if(isSunday(date)||name==='empty')return s;
  if(name==='sept15') {
    const a=s.add({group:'Group A',studentId:'22110104',start:'09:00',end:'10:00',cleanup:10});
    s.move(a.id,'10:30');
    s.add({group:'Group B',studentId:'22110218',start:'10:00',end:'10:30',cleanup:0});
  } else {
    const a=s.add({group:'Robotics Club',studentId:'21120089',start:'08:30',end:'10:00',cleanup:15});
    s.add({group:'Data Science 101',studentId:'22110331',start:'11:00',end:'12:30',cleanup:10});
    s.add({group:'Design Team',studentId:'23110047',start:'14:00',end:'15:30',cleanup:15});
    s.move(a.id,'12:45');
    s.add({group:'Debate Society',studentId:'22110512',start:'10:00',end:'11:00',cleanup:0});
  }
  return s;
}
