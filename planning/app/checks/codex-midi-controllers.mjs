// check: oneoff owner=codex-midi-controllers retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync, writeFileSync, readdirSync, lstatSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const scratch=mkdtempSync(path.join(os.tmpdir(),'mm-controller-ui-')),file=path.join(scratch,'controllers.montage.json')
const app=await startFresh({port:9403,env:{MM_FLAG_MUSIC_STUDIO:'1',MM_ENABLE_LOCK:'1',MM_TEST_WINDOW_SIZE:'1280x800',MM_TEST_SAVEAS_PATH:file}})
const results=[],check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??''))}
const poll=async body=>{for(let n=0;n<80;n++){const r=await app.ev(body);if(r)return r;await wait(100)}return null}
const click=async test=>{await app.ev(`const e=document.querySelector('[data-testid="${test}"]');if(!e)throw Error('missing ${test}');e.click();return true`);await wait(100)}
const set=async(test,value)=>{await app.ev(`const e=document.querySelector('[data-testid="${test}"]'),p=e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(String(value))});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));return true`);await wait(80)}
const rows=()=>app.ev(`return [...document.querySelectorAll('[data-testid="midi-event-row"]')].map(r=>({id:r.dataset.eventId,tick:r.cells[1].textContent,channel:r.cells[2].textContent,type:r.cells[3].textContent,number:r.cells[4].textContent,value:r.cells[5].textContent}))`)
const key=async k=>{await app.ev(`document.querySelector('[data-testid="midi-new-event"]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},ctrlKey:true,bubbles:true,cancelable:true}));return true`);await wait(120)}
const save=async()=>{await key('s');await wait(700)}
const apply=async()=>{await app.ev(`document.querySelector('[data-testid="midi-event-form"]').requestSubmit();return true`);await wait(120)}
const openPanel=async()=>{await app.ev(`const e=document.querySelector('[data-testid="midi-controllers"]');if(e&&!e.open)e.querySelector('summary').click();return !!e`);await wait(100)}
const menu=async text=>{await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Security').click();return true`);await wait(100);await app.ev(`const e=[...document.querySelectorAll('button,[role="menuitem"]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));if(!e)throw Error('missing Security menu item');e.click();return true`);await wait(120)}
const editRow=async id=>{await app.ev(`document.querySelector('[data-event-id="${id}"][data-testid="midi-event-row"] button').click();return true`);await wait(100)}
try{
  await app.ev(`window.__controllerErrors=[];window.addEventListener('error',e=>window.__controllerErrors.push(e.message));document.querySelector('[data-hub="new-music"]').click();return true`);await wait(250);await click('nm-create');await wait(800);await click('midi-new-clip');await click('midi-add-note')
  check('working controller panel is in the actual enabled Music editor',await poll(`return !!document.querySelector('[data-testid="midi-new-event"]')`))
  await openPanel()
  const cases=[['cc',120,1,1,80],['cc',240,2,64,127],['cc',360,1,11,99],['pitchBend',480,16,null,16383],['channelPressure',600,3,null,127],['polyPressure',720,3,61,64],['program',840,1,null,127],['sysex',960,1,null,'7d 01 00 7f']]
  for(const [type,tick,channel,number,value]of cases){await click('midi-new-event');await set('midi-event-type',type);await set('midi-event-tick',tick);await set('midi-event-channel',channel);if(number!==null)await set('midi-event-number',number);await set(type==='sysex'?'midi-event-data':'midi-event-value',value);await apply()}
  const original=await rows()
  check('all eight controller families/presets retain their explicit ranges/channels',original.length===8&&original.find(e=>e.type==='pitchBend')?.value==='16383'&&original.find(e=>e.type==='pitchBend')?.channel==='16'&&original.find(e=>e.type==='sysex')?.value==='4 bytes',original)
  const first=original[0]
  await editRow(first.id);await set('midi-event-value',90);await apply()
  check('event form changes one CC value',(await rows()).find(e=>e.id===first.id)?.value==='90')
  await key('z');check('one shared Undo restores the controller value',(await rows()).find(e=>e.id===first.id)?.value==='80')
  await key('y');check('shared Redo restores the controller edit',(await rows()).find(e=>e.id===first.id)?.value==='90')
  await set('midi-lane-number',64);await set('midi-lane-channel',2)
  check('lane filters exact sustain CC and channel',await app.ev(`const e=document.querySelector('[data-testid="midi-controller-lane"]');return e.querySelectorAll('circle').length===1&&e.querySelector('title')?.textContent.includes('Tick 240, value 127')`))
  await set('midi-lane-number',1);await set('midi-lane-channel',1)
  await app.ev(`const e=document.querySelector('[data-testid="midi-controller-lane"]'),b=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:b.left+300,clientY:b.top+50}));return true`);await wait(100)
  check('double-click empty lane creates an actual snapped controller value',(await rows()).some(e=>e.type==='cc'&&e.number==='1'&&e.tick==='1200'))
  const sys=original.find(e=>e.type==='sysex')
  await editRow(sys.id);await set('midi-event-data','f0 7d 01 f7');await apply()
  check('SysEx wire framing refuses without truncating or applying',await app.ev(`return document.querySelector('[data-testid="midi-controller-error"]')?.textContent.includes('without F0/F7')`)&&(await rows()).find(e=>e.id===sys.id)?.value==='4 bytes')
  await set('midi-event-data','7d 02 03 00 7f');await apply()
  check('SysEx7 payload edit keeps exact byte count',(await rows()).find(e=>e.id===sys.id)?.value==='5 bytes')
  await editRow(first.id);await set('midi-event-value',95);await click('midi-add-note');await apply()
  check('form frozen before another edit refuses stale full-clip overwrite',await app.ev(`return document.querySelector('[data-testid="midi-controller-error"]')?.textContent.includes('changed')`)&&(await rows()).find(e=>e.id===first.id)?.value==='90')
  await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Cancel event edit').click();return true`)
  await editRow(first.id);await click('midi-delete-event');check('explicit Delete event removes only the selected event',(await rows()).length===8)
  await key('z');check('Undo restores event after delete',(await rows()).length===9)
  await save();check('normal save writes controller data',existsSync(file))
  const base=JSON.parse(readFileSync(file,'utf8')),c=base.music.midi.clips[0]
  check('new non-numbered controller types do not inherit stray CC numbers',c.events.filter(e=>!['cc','polyPressure'].includes(e.type)).every(e=>!('number'in e)))
  c.events[0].futureController={keep:'private-controller-ui-marker'};c.futureClip=true;c.notes[0].futureNote=true
  base.music.tracks.find(t=>t.id===c.trackId).name='Private controller fixture track'
  c.events.push(...Array.from({length:1100},(_,i)=>({id:`dense-${i}`,type:'cc',channel:0,number:1,tick:120,value:i%128,futureDense:i})))
  const count=c.events.length
  writeFileSync(file,JSON.stringify(base));await app.open(file,{music:true});await poll(`return !!document.querySelector('[data-testid="midi-event-row"]')`);await openPanel()
  check('event list virtualizes to32 real rows',await app.ev(`return document.querySelectorAll('[data-testid="midi-event-row"]').length===32`))
  check('dense lane bounds drawing with an explicit notice',await app.ev(`return document.querySelectorAll('[data-testid="midi-controller-lane"] circle').length===1024&&document.querySelector('[data-testid="midi-controllers"]').textContent.includes('Dense lane')`))
  await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Next events').click();return true`);await wait(100)
  check('paged event list reaches the next preserved events',await app.ev(`return document.querySelector('[data-testid="midi-event-page"]').textContent.startsWith('Page 2')&&document.querySelectorAll('[data-testid="midi-event-row"]').length===32`))
  await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Previous events').click();return true`);await wait(100)
  await editRow(first.id);await set('midi-event-value',91);await apply();await save()
  const saved=JSON.parse(readFileSync(file,'utf8')).music.midi.clips[0]
  check('open-edit-save preserves every dense event and unknown note/controller field',saved.events.length===count&&saved.events[0].futureController?.keep==='private-controller-ui-marker'&&saved.notes[0].futureNote&&saved.events.find(e=>e.id==='dense-1099')?.futureDense===1099)
  check('SysEx edited bytes survive actual save/reopen',JSON.stringify(saved.events.find(e=>e.id===sys.id).data)===JSON.stringify([125,2,3,0,127]))
  await app.ev(`document.querySelector('[data-testid="midi-controllers"]').scrollIntoView({block:'start'});return true`);await wait(3000);await app.shot(path.join(shotsDir,'codex-midi-controllers.png'))
  const futureFile=path.join(scratch,'future-controller.montage.json'),future=JSON.parse(readFileSync(file,'utf8').split('private-controller-ui-marker').join('plain-future-fixture'))// separate UNPROTECTED project: its plaintext rolling backup is by design, so it must not carry the private marker
  future.music.midi.clips[0].events[0].type='future-controller-v2';const futureMusic=JSON.stringify(future.music)
  writeFileSync(futureFile,JSON.stringify(future));await app.open(futureFile,{music:true})
  check('unsupported future message leaves editor unavailable without dropping data',await app.ev(`return !document.querySelector('[data-testid="midi-new-event"]')&&document.body.textContent.includes('Unsupported MIDI control type')`))
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'s',ctrlKey:true,bubbles:true}));return true`);await wait(700)
  check('actual save preserves unsupported future-message music unchanged',JSON.stringify(JSON.parse(readFileSync(futureFile,'utf8')).music)===futureMusic)
  await app.open(file,{music:true});await poll(`return !!document.querySelector('[data-testid="midi-event-row"]')`);await openPanel()
  const password='Isolated-controllers-password-7391!'
  await menu('Protect with password')
  await app.ev(`for(const e of document.querySelectorAll('[aria-labelledby="proj-protect-title"] input[type="password"]')){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(password)});e.dispatchEvent(new Event('input',{bubbles:true}))}return true`);await wait(100)
  await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Protect project').click();return true`)
  check('existing project protection seals controller metadata',await poll(`return !!document.querySelector('[aria-labelledby="prot-key-title"]')`))
  await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes("I've saved it")).click();return true`);await wait(100)
  await editRow(first.id);await set('midi-event-value',92);await apply();await save()
  check('protected event edit saves encrypted without the private metadata marker',JSON.parse(readFileSync(file,'utf8')).format==='montage-maker-protected-project'&&!readFileSync(file).includes(Buffer.from('private-controller-ui-marker')))
  try{await app.restart({graceful:true})}catch(error){if(!await app.ev(`return !!document.querySelector('#proj-unlock-title')`))throw error}
  check('protected controller project closes gracefully',app.lastGraceful===true)
  if(!await app.ev(`return !!document.querySelector('#proj-unlock-title')`))await menu('Unlock project')
  await app.ev(`const e=document.querySelector('[aria-labelledby="proj-unlock-title"] input[type="password"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(password)});e.dispatchEvent(new Event('input',{bubbles:true}));return true`);await wait(100)
  await app.ev(`document.querySelector('form[aria-labelledby="proj-unlock-title"]').requestSubmit();return true`);await poll(`return !!document.querySelector('[data-testid="midi-event-row"]')`)
  check('password reopen retains edited CC and every event',(await rows()).find(e=>e.id===first.id)?.value==='92'&&await app.ev(`return document.querySelector('[data-testid="midi-event-page"]').textContent.includes('${count} events')`))
  await menu('Lock project')
  check('project lock drops controller editor and protected track name',await poll(`return !document.querySelector('[data-testid="midi-controllers"]')&&!document.body.textContent.includes('Private controller fixture track')&&document.body.textContent.includes('Project locked')`))
  await menu('Unlock project')
  await app.ev(`const e=document.querySelector('[aria-labelledby="proj-unlock-title"] input[type="password"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(password)});e.dispatchEvent(new Event('input',{bubbles:true}));return true`);await wait(100)
  await app.ev(`document.querySelector('form[aria-labelledby="proj-unlock-title"]').requestSubmit();return true`);await poll(`return !!document.querySelector('[data-testid="midi-event-row"]')`)
  check('explicit project unlock restores controller editing without data loss',(await rows()).find(e=>e.id===first.id)?.value==='92')
  check('no renderer exception through controller editing',await app.ev(`return !window.__controllerErrors?.length`))
  await openPanel();await app.ev(`document.querySelector('[data-testid="midi-controllers"]').scrollIntoView({block:'start'});return true`);await wait(1200);await app.shot(path.join(shotsDir,'codex-midi-controllers.png'))
}catch(error){check('harness completed',false,{error:String(error),renderer:await app.ev('return window.__controllerErrors').catch(()=>null)});await app.shot(path.join(shotsDir,'codex-midi-controllers-failure.png')).catch(()=>{})}
finally{await app.stop()}
if(results.some(r=>r.name==='password reopen retains edited CC and every event'&&r.pass)){
  const files=dir=>readdirSync(dir).flatMap(name=>{if(dir===app.data&&name==='lockfile')return [];const f=path.join(dir,name),s=lstatSync(f);if(s.isSymbolicLink())return [];return s.isDirectory()?files(f):[f]})
  const disk=files(app.data);check('protected profile payloads contain no controller metadata marker',disk.every(f=>!readFileSync(f).includes(Buffer.from('private-controller-ui-marker'))),{regularFiles:disk.length,excluded:'root singleton lock metadata; no symlinks followed'})
}
writeFileSync('planning/reports/DAW-D5-harness.json',JSON.stringify({results},null,2));console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`);process.exit(results.every(r=>r.pass)?0:1)
