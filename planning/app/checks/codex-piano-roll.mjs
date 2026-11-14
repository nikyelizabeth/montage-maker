// check: oneoff owner=codex-piano-roll retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync, writeFileSync, readdirSync, lstatSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const size = process.argv[2] ?? '1280x800', scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-piano-ui-')), file = path.join(scratch, 'piano.montage.json')
const app = await startFresh({ port: size === '1280x800' ? 9401 : 9402, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file } })
const results = [], check = (name, pass, detail) => { results.push({name,pass:!!pass,detail}); console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??'')) }
let viewportSocket=null
const ensure4kViewport=async()=>{
  if(size!=='3840x2160')return
  const actual=await app.ev('return {width:innerWidth,height:innerHeight}')
  if(actual.width===3840&&actual.height===2160)return
  console.log('Native frame was constrained by the current display; testing real renderer at emulated4K',actual)
  const target=(await app.targets()).find(t=>t.type==='page'&&!t.url.startsWith('devtools:'));viewportSocket=new WebSocket(target.webSocketDebuggerUrl)
  await new Promise(r=>viewportSocket.onopen=r)
  await new Promise(resolve=>{viewportSocket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1){if(m.error)throw Error(JSON.stringify(m.error));resolve()}};viewportSocket.send(JSON.stringify({id:1,method:'Emulation.setDeviceMetricsOverride',params:{width:3840,height:2160,deviceScaleFactor:1,mobile:false}}))})
  await wait(200)
}
const poll = async body => { for(let n=0;n<60;n++){const value=await app.ev(body);if(value)return value;await wait(150)}return null }
const click = async test => { await app.ev(`const el=document.querySelector('[data-testid="${test}"]'); if(!el)throw Error('missing ${test}');el.click();return true`);await wait(150) }
const key = async (k, extra={}) => app.ev(`const el=document.activeElement;el.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
const focus = test => app.ev(`document.querySelector('[data-testid="${test}"]').focus();return true`)
const snapshot = () => app.ev(`return [...document.querySelectorAll('[data-testid="piano-note"]')].map(e=>e.getAttribute('aria-label'))`)
const field = async(test,value) => { await app.ev(`const el=document.querySelector('[data-testid="${test}"]');el.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(String(value))});el.dispatchEvent(new Event('input',{bubbles:true}));return true`);await wait(50);await key('Enter');await wait(100) }
const save = async () => { await focus('piano-scroll');await key('s',{ctrlKey:true});await wait(1200) }
const menu = async text => { await app.ev(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Security');b.click();return true`);await wait(100);await app.ev(`const b=[...document.querySelectorAll('button,[role="menuitem"]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));if(!b)throw Error('missing menu item');b.click();return true`);await wait(200) }
const nativeSpace = async () => {
  const target=(await app.targets()).find(t=>t.type==='page'&&!t.url.startsWith('devtools:')),ws=new WebSocket(target.webSocketDebuggerUrl);let seq=0;const pending=new Map()
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};await new Promise(r=>ws.onopen=r)
  const send=(method,params={})=>new Promise(r=>{const id=++seq;pending.set(id,r);ws.send(JSON.stringify({id,method,params}))})
  try{await send('Emulation.setFocusEmulationEnabled',{enabled:true});await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,text:' '});await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32})}finally{ws.close()}
}
try {
  await app.ev(`window.__pianoErrors=[];window.addEventListener('error',e=>window.__pianoErrors.push(e.message));return true`)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`);await wait(300);await click('nm-create');await wait(1000)
  check('piano editor mounts only in the enabled Music workspace',await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`))
  await click('midi-new-clip');await click('midi-add-note')
  await app.ev(`document.querySelector('[id="inspector-tab-midiNotes"]')?.click();return true`);await wait(150)
  check('real Add note creates note and shared Inspector',await poll(`return document.querySelector('[data-testid="piano-note"]')?.getAttribute('aria-label')?.includes('velocity 100') && !!document.querySelector('[data-testid="midi-note-velocity"]')`),await snapshot())
  await focus('piano-scroll');await key('ArrowRight');await key('ArrowUp');await key('ArrowRight',{shiftKey:true});await wait(150)
  check('focused arrows move and resize instead of locating transport',(await snapshot())[0]?.includes('Pitch 61, tick 120, duration 240'),await snapshot())
  await field('midi-note-velocity',77)
  check('shared Inspector commits note velocity',(await snapshot())[0]?.includes('velocity 77'),await snapshot())
  const beforeText=await snapshot();await focus('midi-note-velocity');await key('Delete');await key('ArrowLeft');await key('z',{ctrlKey:true});await wait(100)
  check('typing owns Delete/arrows/text undo and keeps notes intact',JSON.stringify(await snapshot())===JSON.stringify(beforeText))
  await focus('piano-scroll');await key('z',{ctrlKey:true});await wait(100)
  check('one shared Undo reverses velocity only',(await snapshot())[0]?.includes('velocity 100'),await snapshot())
  await key('y',{ctrlKey:true});await wait(100)
  check('shared Redo restores velocity',(await snapshot())[0]?.includes('velocity 77'))
  // Actual React pointer handlers, with the same coordinates/deltas as a pointer drag.
  await app.ev(`const e=document.querySelector('[data-testid="piano-note"]');e.scrollIntoView({block:'center',inline:'center'});return true`);await wait(150)
  await app.ev(`const e=document.querySelector('[data-testid="piano-note"]'),b=e.getBoundingClientRect(),x=b.left+4,y=b.top+8;for(const [type,dx]of[['pointerdown',0],['pointermove',30],['pointerup',30]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0,pointerId:1,clientX:x+dx,clientY:y}));return true`);await wait(100)
  check('pointer move commits one snapped note edit',(await snapshot())[0]?.includes('tick 240'),await snapshot())
  await app.ev(`const e=document.querySelector('[data-testid="piano-note"]'),b=e.getBoundingClientRect(),x=b.right-2,y=b.top+8;for(const [type,dx]of[['pointerdown',0],['pointermove',30],['pointerup',30]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0,pointerId:2,clientX:x+dx,clientY:y}));return true`);await wait(100)
  check('pointer edge resize commits duration',(await snapshot())[0]?.includes('duration 360'),await snapshot())
  await focus('piano-scroll');await key('Insert');await wait(100);await key('a',{ctrlKey:true});await wait(100)
  check('Insert and scoped Select All share note selection',await app.ev(`return document.querySelector('[data-testid="midi-selection-count"]').textContent.startsWith('2 notes selected')`))
  await key('Delete');await wait(100);check('delete selected notes is one action',(await snapshot()).length===0)
  await key('z',{ctrlKey:true});await wait(100);check('one Undo restores both notes',(await snapshot()).length===2)
  const beforeCancel=await snapshot()
  await app.ev(`const e=document.querySelector('[data-testid="piano-note"]'),b=e.getBoundingClientRect(),x=b.left+4,y=b.top+8;for(const [type,dx]of[['pointerdown',0],['pointermove',30],['lostpointercapture',30],['pointerup',30]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0,pointerId:3,clientX:x+dx,clientY:y}));return true`);await wait(100)
  check('lost pointer capture cancels instead of committing',JSON.stringify(await snapshot())===JSON.stringify(beforeCancel))
  await save();check('normal Save writes the real UI project',existsSync(file))
  const plain=JSON.parse(readFileSync(file,'utf8')),saved=plain.music
  check('save contains exact edited note data',saved?.midi?.clips[0]?.notes.length===2&&saved.midi.clips[0].notes.some(n=>n.velocity===77&&n.tick===240&&n.duration===360),saved?.midi?.clips[0]?.notes)
  // Keep unknown metadata/controllers through a real open/edit/save, not a second editor model.
  saved.midi.clips[0].notes[0].futureNote={keep:'piano-future-marker'};saved.midi.clips[0].futureClip=true;saved.midi.futureData=true
  saved.midi.clips[0].events=[{id:'future-cc',tick:0,channel:0,type:'cc',number:64,value:127,futureControl:true}]
  writeFileSync(file,JSON.stringify(plain));await app.open(file,{music:true})
  await poll(`return !!document.querySelector('[data-testid="piano-note"]')`)
  check('save-close-reopen restores the visible notes',(await snapshot()).length===2)
  await click('midi-add-note');await save()
  const round=JSON.parse(readFileSync(file,'utf8')).music
  check('real edit/save preserves unknown note/clip/controller data',round.midi.futureData&&round.midi.clips[0].futureClip&&round.midi.clips[0].notes[0].futureNote?.keep==='piano-future-marker'&&round.midi.clips[0].events[0].futureControl)
  // D8c (da641e3) lifted the MIDI refusal for instrument tracks: no false "MIDI playback unsupported" notice may show now.
  check('no stale MIDI-playback refusal now that instruments play',await app.ev(`return !(document.querySelector('[data-testid="music-feature-notice"]')?.textContent||'').includes('MIDI playback')`))
  await ensure4kViewport()
  await app.ev(`document.querySelector('[id="inspector-tab-midiNotes"]')?.click();document.querySelector('[data-testid="piano-roll"]').scrollIntoView({block:'start'});return true`);await wait(3500)
  const viewport=await app.ev(`return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,screenWidth:screen.width,screenHeight:screen.height}`)
  check('real renderer has requested viewport (4K emulated if native display constrained)',viewport.width===Number(size.split('x')[0])&&viewport.height===Number(size.split('x')[1]),{...viewport,emulated:!!viewportSocket})
  check('editor toolbar stays inside its horizontal bounds',await app.ev(`const p=document.querySelector('[data-testid="piano-roll"]'),b=p.getBoundingClientRect();return [...p.querySelectorAll('.arr-toolbar button,.arr-toolbar select')].every(e=>{const r=e.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1})`))
  await app.shot(path.join(shotsDir,`codex-piano-roll-${size}.png`))
  await focus('midi-add-note');const countBeforeSpace=(await snapshot()).length;await nativeSpace();await wait(150)
  check('native Space activates toolbar Add note without transport collision',(await snapshot()).length===countBeforeSpace+1)
  await save()
  if(size==='1280x800') {
    const password='Isolated-piano-password-7391!'
    await menu('Protect with password')
    await app.ev(`const inputs=[...document.querySelectorAll('[aria-labelledby="proj-protect-title"] input[type="password"]')];for(const el of inputs){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(password)});el.dispatchEvent(new Event('input',{bubbles:true}))}return inputs.length`);await wait(150)
    await app.ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Protect project').click();return true`)
    check('existing project protection completes',await poll(`return !!document.querySelector('[aria-labelledby="prot-key-title"]')`))
    await app.ev(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes("I've saved it"));b?.click();return !!b`);await wait(200)
    await click('midi-add-note');await save()
    const protectedCount=(await snapshot()).length
    check('protected note edits save without plaintext note metadata',JSON.parse(readFileSync(file,'utf8')).format==='montage-maker-protected-project'&&!readFileSync(file).includes(Buffer.from('piano-future-marker')))
    try{await app.restart({graceful:true})}catch(error){if(!await app.ev(`return !!document.querySelector('#proj-unlock-title')`))throw error}
    check('app closes gracefully with protected MIDI edits',app.lastGraceful===true)
    if(!await app.ev(`return !!document.querySelector('#proj-unlock-title')`))await menu('Unlock project')
    await app.ev(`const el=document.querySelector('[aria-labelledby="proj-unlock-title"] input[type="password"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(password)});el.dispatchEvent(new Event('input',{bubbles:true}));return true`);await wait(100)
    await app.ev(`document.querySelector('[aria-labelledby="proj-unlock-title"] form')?.requestSubmit();const form=document.querySelector('form[aria-labelledby="proj-unlock-title"]');form?.requestSubmit();return !!form`)
    await poll(`return !!document.querySelector('[data-testid="piano-note"]')`)
    check('password unlock reopens every protected edited note',(await snapshot()).length===protectedCount)
    await click('midi-delete-clip');await click('midi-remove-empty-track')
    check('explicit clip and empty-track removal restores supported audio state',await app.ev(`return !document.querySelector('[data-testid="music-feature-notice"]')`))
    // No clip exists while the shared history handles these Undo commands.
    await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}));return true`);await wait(100)
    await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}));return true`);await wait(100)
    check('undoing removals restores all protected notes',(await snapshot()).length===protectedCount)
    await app.ev(`document.querySelector('[data-testid="piano-roll"]').scrollIntoView({block:'center'});return true`);await app.shot(path.join(shotsDir,'codex-piano-roll-protected.png'))
  }
}catch(error){check('harness completed',false,{error:String(error),renderer:await app.ev('return window.__pianoErrors').catch(()=>null)});await app.shot(path.join(shotsDir,`codex-piano-roll-${size}-failure.png`)).catch(()=>{})}
finally{viewportSocket?.close();await app.stop()}
if(size==='1280x800'&&results.some(r=>r.name==='password unlock reopens every protected edited note'&&r.pass)) {
  const files=dir=>readdirSync(dir).flatMap(name=>{if(dir===app.data&&name==='lockfile'){console.log('transient root process singleton lock metadata excluded');return []}const f=path.join(dir,name),stat=lstatSync(f);if(stat.isSymbolicLink())return [];return stat.isDirectory()?files(f):[f]})
  const disk=files(app.data)
  check('protected current profile payloads contain no private MIDI metadata marker',disk.every(f=>!readFileSync(f).includes(Buffer.from('piano-future-marker'))),{regularFiles:disk.length})
}
writeFileSync(`planning/reports/DAW-D4-${size}.json`,JSON.stringify({results},null,2));console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`);process.exit(results.every(r=>r.pass)?0:1)
