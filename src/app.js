import { minutes, time, isSunday, validDate, preset } from './booking.js';
import { StaffManager, ROOMS, LABELS, localClock, stamp, plannedSpan, busySpan, displayInstant, validateBackup } from './staff.js';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE='studyroom.schedules.v1', SCENARIO_STORAGE='studyroom.scenario.staff.v1', ROOM=ROOMS[0], SCENARIO_DATE='2026-09-15';
let manager=new StaffManager(), baseline=null, live=false, pendingAction=null, storageKey=SCENARIO_STORAGE, storageFault=false;
const labels={...LABELS,FREE:'Room free',CLOSED:'Closed',RESERVED:'Reserved · awaiting check-in',RESERVED_BUFFER:'Reserved for cleanup'};
function notice(message,error=false){$('app-notice').hidden=false;$('app-notice').className=`notice${error?' error':''}`;$('app-notice').textContent=message;}
function clock(){
  if(live)return localClock();
  if(!validDate($('date-input').value)||!$('check-time').value)throw new Error('Select a valid processing date and time.');
  minutes($('check-time').value);return {date:$('date-input').value,time:$('check-time').value};
}
function persist(){
  const latest=localStorage.getItem(storageKey);
  if(latest!==baseline)throw new Error('The schedule changed in another tab. Reload before making changes.');
  const serialized=JSON.stringify(manager.contexts);localStorage.setItem(storageKey,serialized);baseline=serialized;
}
function transact(fn,message,recover=false){
  const before=structuredClone(manager.contexts);
  try{if(storageFault&&!recover)throw new Error('Saved data could not be loaded. Reload, import a valid backup, or switch workspace before making changes.');fn(clock());persist();storageFault=false;$('booking-form').inert=false;render();notice(message);return true;}
  catch(e){manager=new StaffManager(before);notice(e.message,true);return false;}
}
function seedScenario(){
  const records=manager.records(ROOM,SCENARIO_DATE),tag='library-15sept-staff-v1';
  if(records.some(r=>r.scenarioId===tag))return;
  const original=records.find(r=>r.group==='Group A'&&r.start==='09:00'&&r.end==='10:00'&&r.cleanup===10&&r.status==='CONFIRMED');
  const move=original&&records.find(r=>r.linkedBookingId===original.id&&r.status==='PENDING'&&r.start==='10:30');
  const groupB=records.find(r=>r.group==='Group B'&&r.start==='10:00'&&r.end==='10:30'&&r.status==='CONFLICT');
  if(original&&move&&groupB){for(const r of [original,move,groupB])r.scenarioId=tag;original.note ||= 'Needs 10 minutes to put away the projector.';return;}
  const sample=preset(SCENARIO_DATE,'sept15').records;
  sample[0].note='Needs 10 minutes to put away the projector.';
  if(manager.conflicts({...sample[0],room:ROOM,date:SCENARIO_DATE},{date:SCENARIO_DATE,time:'09:30'}).length)return;
  (manager.contexts[manager.key(ROOM,SCENARIO_DATE)] ||= []).push(...sample.map(r=>({...r,scenarioId:tag})));
}
function loadWorkspace(key){
  const previous={manager,baseline,storageKey,storageFault},raw=localStorage.getItem(key);
  try{
    const next=new StaffManager(validateBackup(JSON.parse(raw||'{}')));
    manager=next;baseline=raw;storageKey=key;
    if(key===SCENARIO_STORAGE){seedScenario();persist();}
    storageFault=false;$('booking-form').inert=false;
  }catch(e){
    ({manager,baseline,storageKey,storageFault}=previous);
    if(key===storageKey){baseline=raw;storageFault=true;$('booking-form').inert=true;}
    throw e;
  }
}
try{loadWorkspace(SCENARIO_STORAGE);}
catch(e){storageFault=true;notice(`Could not read or save schedules: ${e.message} Check your backup before continuing.`,true);$('booking-form').inert=true;}
$('date-input').value=SCENARIO_DATE;$('check-time').value='09:30';
function defaultTimes(){
  const n=clock(),start=Math.min(960,Math.max(420,Math.ceil(minutes(n.time)/30)*30));
  $('req-start').value=time(start);$('req-end').value=time(Math.min(start+60,1020));
}
function formData(){return {room:ROOM,date:$('date-input').value,group:$('req-group').value.trim(),studentId:$('req-student-id').value.trim(),start:$('req-start').value,end:$('req-end').value,cleanup:$('req-cleanup').value===''?NaN:Number($('req-cleanup').value),note:$('req-note').value.trim()};}
function preview(){
  let text,error=false;
  try{const data=formData();manager.check({...data,group:data.group||'Group',studentId:data.studentId||'Student'},clock());text=`Available: ${data.start}–${data.end}. Ready for the next group at ${time(minutes(data.end)+data.cleanup)}.`;}
  catch(e){text=e.message;error=true;}
  $('form-preview-banner').textContent=text;$('form-preview-banner').className=`preview${error?' error':''}`;$('submit-booking').disabled=error;
}
const badge=status=>`<span class="badge ${status.toLowerCase()}">${esc(labels[status]||status)}</span>`;
const button=(name,action,id,cls='',disabled=false)=>`<button type="button" data-action="${action}" data-id="${esc(id)}" class="${cls}" ${disabled?'disabled':''}>${name}</button>`;
function renderRoom(now){
  const state=manager.roomState(ROOM,now),r=state.record;
  $('status-time').textContent=`ROOM STATUS AT ${now.time} · ${now.date.split('-').reverse().join('/')}`;
  $('room-state').className=`badge ${state.status.toLowerCase()}`;$('room-state').textContent=labels[state.status];
  let detail='The room is free. Check in a group with a confirmed booking.',action='';
  if(r){
    detail=`${r.group} · ${r.start}–${r.end} · ${r.cleanup} min cleanup.`;
    if(state.status==='ACTIVE'){detail+=state.overdue?' Overdue: the group has not checked out.':' Checked in.';action=button('Check out','checkout',r.id,'button primary');}
    else if(state.status==='CLEANING'){detail+=` Checked out at ${displayInstant(r.actualEndAt)}. Minimum cleanup until ${displayInstant(r.actualReadyAt)}.`;action=button('Confirm cleanup complete','clean',r.id,'button primary',stamp(now.date,now.time)<r.actualReadyAt);}
    else if(state.status==='RESERVED'){detail+=' Awaiting group check-in.';action=button('Check in','checkin',r.id,'button primary');}
    else detail+=' The room remains reserved until the scheduled cleanup ends.';
  }else if(state.status==='CLOSED')detail='Outside opening hours. Open Monday–Saturday, 07:00–17:00.';
  $('room-detail').textContent=detail;$('room-action').innerHTML=action;
  // Earliest usable minute from the chosen point, following consecutive occupied intervals.
  let ready=Math.max(stamp(now.date,now.time),stamp(now.date,'07:00')),changed=true;
  const physical=manager.all(ROOM).find(x=>['ACTIVE','CLEANING'].includes(x.record.status));
  while(changed){changed=false;for(const x of manager.all(ROOM).filter(x=>['CONFIRMED','ACTIVE','CLEANING'].includes(x.record.status))){const [s,e]=busySpan(x.date,x.record,now);if(s<=ready&&ready<e){ready=e;changed=true;}}}
  let summary=isSunday(now.date)||ready>=stamp(now.date,'17:00')?'No further availability within opening hours today.':`Room ready from ${displayInstant(ready)}.`;
  if(physical)summary=physical.record.status==='ACTIVE'?`Scheduled ready time: ${displayInstant(plannedSpan(physical.date,physical.record)[1])}; requires checkout and completed cleanup.`:`Cleanup confirmation required; earliest ${displayInstant(physical.record.actualReadyAt)}.`;
  $('ready-summary').textContent=summary;
}
function renderGrid(now){
  const date=$('date-input').value,records=manager.records(ROOM,date),startDay=stamp(date,'00:00'),closed=isSunday(date);
  const count=records.filter(r=>['CONFIRMED','ACTIVE','CLEANING'].includes(r.status)).length;
  $('grid-summary').textContent=`${date.split('-').reverse().join('/')} · ${closed?'Closed on Sunday':`${count} booking${count===1?'':'s'} in effect`}`;
  const relevant=manager.all(ROOM).filter(x=>x.date===date||['ACTIVE','CLEANING'].includes(x.record.status));
  const edges=new Set(Array.from({length:21},(_,i)=>420+i*30));
  for(const {date:d,record:r} of relevant){
    const span=busySpan(d,r,now);for(const at of [...span,stamp(d,r.end)]){const m=(at-startDay)/60000;if(m>420&&m<1020)edges.add(m);}
  }
  const points=[...edges].sort((a,b)=>a-b),rows=[];
  for(let i=0;i<points.length-1;i++){
    const s=points[i],e=points[i+1],at=startDay+s*60000;
    const hits=relevant.filter(x=>['CONFIRMED','ACTIVE','CLEANING'].includes(x.record.status)&&at<busySpan(x.date,x.record,now)[1]&&startDay+e*60000>busySpan(x.date,x.record,now)[0]);
    const hit=hits.find(x=>['ACTIVE','CLEANING'].includes(x.record.status))||hits[0];
    const pending=records.filter(r=>['PENDING','CONFLICT'].includes(r.status)&&minutes(r.start)<e&&minutes(r.end)+r.cleanup>s);
    const cleanup=hit&&(hit.record.status==='CLEANING'||at>=stamp(hit.date,hit.record.end));
    const state=closed?'Closed':hit?(cleanup?'Cleanup / reserved':hit.record.group):'Free';
    const kind=hit?(cleanup?'cleaning':hit.record.status.toLowerCase()):'';
    let note=hit?`${hit.record.group} · ${cleanup?'until '+displayInstant(busySpan(hit.date,hit.record,now)[1]):labels[hit.record.status]}`:'';
    if(pending.length)note+=(note?' · ':'')+pending.map(r=>`${r.group}: ${LABELS[r.status]}`).join('; ');
    rows.push(`<button type="button" class="slot" data-slot="${s}" ${closed||hit?'disabled':''} aria-label="${esc(`${time(s)}–${time(e)} ${state}`)}"><span>${time(s)}–${time(e)}</span><span class="${kind}">${esc(state)}</span><span>${esc(note||'Available')}</span></button>`);
  }
  $('availability-grid-rows').innerHTML=rows.join('');
}
function renderPending(now){
  const rows=manager.records(ROOM,$('date-input').value).filter(r=>['PENDING','CONFLICT'].includes(r.status));$('queue-count').textContent=rows.length;
  $('pending-list').innerHTML=rows.map(r=>{
    let reason='This request is ready for approval.';let disabled=false;
    try{manager.check({...r,room:ROOM,date:$('date-input').value},now,r.linkedBookingId);}catch(e){reason=e.message;disabled=true;}
    const old=r.linkedBookingId?manager.all(ROOM).find(x=>x.record.id===r.linkedBookingId)?.record:null;
    return `<article class="request"><div class="request-head"><strong>${esc(r.group)}</strong>${badge(r.status)}</div><p>${r.start}–${r.end} · ${r.cleanup} min cleanup</p>${old?`<p>Original booking ${old.start}–${old.end} ${old.status==='CONFIRMED'?'remains in effect':'· '+LABELS[old.status]}. Replaced only after approval.</p>`:''}<p>${esc(reason)}</p><div class="request-actions">${button('Approve','approve',r.id,'button primary',disabled)}${button('Decline','cancel',r.id,'button secondary')}</div></article>`;
  }).join('')||'<p class="empty">No requests awaiting a decision for this date.</p>';
}
function renderList(now){
  const records=manager.records(ROOM,$('date-input').value),query=$('booking-search').value.trim().toLocaleLowerCase('en'),filter=$('status-filter').value;
  const rows=records.filter(r=>(filter==='all'||(filter==='current'?['CONFIRMED','ACTIVE','CLEANING','PENDING','CONFLICT'].includes(r.status):r.status===filter))&&`${r.group} ${r.studentId}`.toLocaleLowerCase('en').includes(query)).sort((a,b)=>minutes(a.start)-minutes(b.start));
  $('booking-count').textContent=`${rows.length} booking${rows.length===1?'':'s'} shown · ${records.length} total records on this date`;
  $('bookings-tbody').innerHTML=rows.map(r=>{
    let actions=button('Details','detail',r.id);
    if(r.status==='CONFIRMED'){
      const canCheckIn=$('date-input').value===now.date&&minutes(now.time)>=minutes(r.start)&&minutes(now.time)<minutes(r.end);
      actions+=button('Check in','checkin',r.id,'',!canCheckIn)+button('Cancel booking','cancel',r.id,'cancel');
    }
    if(r.status==='ACTIVE')actions+=button('Check out','checkout',r.id);
    if(r.status==='CLEANING')actions+=button('Finish cleanup','clean',r.id,'',stamp(now.date,now.time)<r.actualReadyAt);
    if(['PENDING','CONFLICT'].includes(r.status))actions+=button('Decline','cancel',r.id,'cancel');
    return `<tr><td><strong>${esc(r.group)}</strong><small>${esc(r.studentId)}</small></td><td>${r.start}–${r.end}${r.actualStartAt?`<small>In: ${displayInstant(r.actualStartAt)}</small>`:''}${r.actualEndAt?`<small>Out: ${displayInstant(r.actualEndAt)}</small>`:''}</td><td>${r.cleanup} min${r.actualReadyAt?`<small>Earliest: ${displayInstant(r.actualReadyAt)}</small>`:''}</td><td>${badge(r.status)}</td><td><div class="row-actions">${actions}</div></td></tr>`;
  }).join('')||'<tr><td colspan="5" class="empty">No matching bookings. Choose another date, change the filter, or create a booking.</td></tr>';
}
function render(){
  try{const now=clock();$('live-clock').textContent=`Now: ${displayInstant(Date.now())}`;$('time-mode').textContent=(storageKey===SCENARIO_STORAGE?'Scenario workspace. ':'Daily management workspace. ')+(live?'Using the current date and time.':'Actions are recorded at the selected processing date and time.');$('workspace-storage-note').textContent=storageKey===SCENARIO_STORAGE?'Scenario decisions are saved separately from your daily bookings in this browser.':'Daily schedules are saved in this browser. Export a backup to keep your booking log.';renderRoom(now);renderGrid(now);renderPending(now);renderList(now);preview();}
  catch(e){notice(e.message,true);$('submit-booking').disabled=true;}
}
const legacyHistoryLabels = {"Tạo đặt phòng":"Booking created","Yêu cầu cũ hết hiệu lực":"Previous move request closed","Hủy lịch / từ chối":"Cancel / decline","Đổi lịch được duyệt":"Move approved","Duyệt yêu cầu":"Approve request","Nhận phòng":"Check in","Trả phòng":"Check out","Xác nhận dọn xong":"Confirm cleanup complete","Tự xác nhận sau khi hết trùng lịch":"Automatically confirmed after conflict cleared"};
function showDetails(id){
  const {record:r,date}=manager.locate(id);
  $('history-content').innerHTML=`<p><strong>${esc(r.group)}</strong> · ${esc(r.studentId)}</p><p>${date.split('-').reverse().join('/')} · ${r.start}–${r.end} · ${r.cleanup} min cleanup</p><p>${badge(r.status)}</p>${r.note?`<p>Notes: ${esc(r.note)}</p>`:''}${r.cancelReason?`<p>Reason: ${esc(r.cancelReason)}</p>`:''}${r.actualStartAt?`<p>Check-in: ${displayInstant(r.actualStartAt)}</p>`:''}${r.actualEndAt?`<p>Checkout: ${displayInstant(r.actualEndAt)}</p>`:''}<h3>Activity history</h3><ol>${(r.history||[]).map(h=>`<li>${esc(legacyHistoryLabels[h.action]||h.action)}<small>${displayInstant(h.at)}${h.note?' · '+esc(h.note):''}</small></li>`).join('')||'<li>Record retained from a previously saved schedule.</li>'}</ol>`;
  $('history-dialog').showModal();
}
const actionNames={checkin:'Check in',checkout:'Check out',clean:'Confirm cleanup complete',cancel:'Cancel / decline',approve:'Approve request'};
document.addEventListener('click',event=>{
  const slot=event.target.closest('[data-slot]');
  if(slot&&!slot.disabled){const start=Number(slot.dataset.slot);$('req-start').value=time(start);$('req-end').value=time(Math.min(start+60,1020));preview();$('req-group').focus();return;}
  const el=event.target.closest('[data-action]');if(!el)return;
  try{
    if(el.dataset.action==='detail'){showDetails(el.dataset.id);return;}
    const r=manager.locate(el.dataset.id).record;pendingAction={action:el.dataset.action,id:r.id};
    $('dialog-title').textContent=actionNames[pendingAction.action];
    const description={checkin:'Record that the group has started using the room.',checkout:`Record checkout. ${r.cleanup?`The room will remain in cleanup for at least ${r.cleanup} minutes, then staff must confirm that cleanup is complete.`:'No cleanup time is required; the room becomes available immediately.'}`,clean:'Confirm that the room is clean and ready for the next group.',cancel:'The booking and reason stay in the activity history. Conflicting requests will be rechecked.',approve:'The original is replaced only if the new time is clear. Conflicting requests will then be rechecked.'};
    $('dialog-description').textContent=`${r.group} · ${r.start}–${r.end}\n${description[pendingAction.action]}`;
    $('cancel-reason-wrap').hidden=pendingAction.action!=='cancel';$('cancel-reason').required=pendingAction.action==='cancel';$('cancel-reason').value='';$('dialog-error').hidden=true;$('dialog-confirm').className=`button ${pendingAction.action==='cancel'?'danger':'primary'}`;
    $('action-dialog').showModal();
  }catch(e){notice(e.message,true);}
});
$('action-form').onsubmit=event=>{
  event.preventDefault();if(!pendingAction)return;const {action,id}=pendingAction;
  const done=transact(now=>{
    if(action==='checkin')manager.checkIn(id,now);if(action==='checkout')manager.checkOut(id,now);if(action==='clean')manager.finishCleaning(id,now);if(action==='cancel')manager.cancel(id,$('cancel-reason').value,now);if(action==='approve')manager.approve(id,now);
  },`${actionNames[action]} completed. The schedule and room status have been updated.`);
  if(done){$('action-dialog').close();pendingAction=null;}
  else{$('dialog-error').textContent=$('app-notice').textContent;$('dialog-error').hidden=false;}
};
for(const id of ['dialog-close','dialog-back'])$(id).onclick=()=>$('action-dialog').close();
$('history-close').onclick=()=>$('history-dialog').close();
$('booking-form').onsubmit=event=>{event.preventDefault();if(transact(now=>manager.create(formData(),now),'Booking confirmed for the group.')){$('req-group').value='';$('req-student-id').value='';$('req-note').value='';preview();}};
for(const id of ['req-group','req-student-id','req-start','req-end','req-cleanup','req-note'])$(id).addEventListener('input',preview);
for(const id of ['date-input','check-time'])$(id).addEventListener('change',()=>{live=false;render();});
$('today').onclick=()=>{try{loadWorkspace(STORAGE);live=true;const now=localClock();$('date-input').value=now.date;$('check-time').value=now.time;defaultTimes();render();notice('Daily management opened. Your saved bookings are preserved.');}catch(e){notice(e.message,true);}};
$('open-scenario').onclick=()=>{try{loadWorkspace(SCENARIO_STORAGE);live=false;$('date-input').value=SCENARIO_DATE;$('check-time').value='09:30';defaultTimes();render();notice('Viewing the library scenario at 09:30. Saved scenario decisions are preserved.');}catch(e){notice(e.message,true);}};
$('booking-search').addEventListener('input',()=>renderList(clock()));$('status-filter').addEventListener('change',()=>renderList(clock()));
$('export-data').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:2,contexts:manager.contexts},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=storageKey===SCENARIO_STORAGE?'studyroom-scenario.json':'studyroom-schedules.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import-data').onchange=async event=>{
  const targetWorkspace=storageKey;
  try{const file=event.target.files[0];if(!file)return;if(file.size>5_000_000)throw new Error('Backup exceeds 5 MB.');const data=JSON.parse(await file.text());if(storageKey!==targetWorkspace)throw new Error('The workspace changed while reading the backup. Select the file again.');if(![1,2].includes(data.version))throw new Error('Invalid backup format.');validateBackup(data.contexts);if(!window.confirm('Replace schedules in the current workspace with this backup? Export a backup first if you need to keep them.'))return;transact(()=>{manager=new StaffManager(data.contexts);},'Backup imported into the current workspace.',true);}
  catch(e){notice(e.message,true);}finally{event.target.value='';}
};
window.addEventListener('storage',event=>{if(event.key===storageKey){try{manager=new StaffManager(validateBackup(JSON.parse(event.newValue||'{}')));baseline=event.newValue;storageFault=false;$('booking-form').inert=false;render();notice('Schedule updated from another staff tab.');}catch{storageFault=true;$('booking-form').inert=true;notice('Data from another tab is invalid. Reload the page.',true);}}});
setInterval(()=>{if(live){const n=localClock();$('date-input').value=n.date;$('check-time').value=n.time;}render();},30000);
defaultTimes();render();
