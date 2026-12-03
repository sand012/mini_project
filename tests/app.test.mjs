import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the browser entry point with a small DOM/storage boundary.
async function workspace(saved={}) {
  const elements=new Map(),storage=new Map(Object.entries(saved));
  const element=id=>{
    if(!elements.has(id))elements.set(id,{
      value:id==='req-cleanup'?'0':id==='status-filter'?'current':'',
      textContent:'',innerHTML:'',files:[],addEventListener(){},focus(){},
      showModal(){},close(){},
    });
    return elements.get(id);
  };
  const previous={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage,setInterval:globalThis.setInterval};
  globalThis.document={getElementById:element,addEventListener(){}};
  globalThis.window={addEventListener(){},confirm:()=>true};
  globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  globalThis.setInterval=()=>0;
  await import(`../src/app.js?test=${crypto.randomUUID()}`);
  return {element,storage,restore:()=>Object.assign(globalThis,previous)};
}
const scenarioKey='studyroom.scenario.staff.v1',dailyKey='studyroom.schedules.v1';

test('app: a valid backup recovers a workspace whose saved JSON is corrupted',async()=>{
  const env=await workspace({[scenarioKey]:'broken JSON'});
  try{
    assert.equal(env.element('booking-form').inert,true);
    const input=env.element('import-data');
    input.files=[{size:30,text:async()=>JSON.stringify({version:2,contexts:{}})}];
    await input.onchange({target:input});
    assert.equal(env.storage.get(scenarioKey),'{}');
    assert.equal(env.element('booking-form').inert,false);
    assert.match(env.element('app-notice').textContent,/Backup imported/);
  }finally{env.restore();}
});

test('app: switching workspace while a backup is being read cannot replace the new workspace',async()=>{
  const env=await workspace();
  try{
    let finishReading;
    const input=env.element('import-data');
    input.files=[{size:30,text:()=>new Promise(resolve=>{finishReading=resolve;})}];
    const importing=input.onchange({target:input});
    env.element('today').onclick();
    finishReading(JSON.stringify({version:2,contexts:{}}));
    await importing;
    assert.equal(env.storage.has(dailyKey),false);
    assert.match(env.element('app-notice').textContent,/workspace changed/);
  }finally{env.restore();}
});
