// check: oneoff owner=codex-completed-recording-recovery retire-after=never
import { startFresh,wait,shotsDir } from './lib/fresh.mjs'
import {readdirSync,lstatSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import path from 'node:path'
// Inlined from src/shared/audioProtocol.ts nullInputSample (plain node cannot import named exports from that .ts).
const nullInputSample=(n,ch)=>(((n*7+ch*13)%2048)-1024)/2048
const app=await startFresh({port:9397,env:{MM_FLAG_MUSIC_STUDIO:'1',MM_ENABLE_LOCK:'1',MM_TEST_WINDOW_SIZE:'1280x800',MM_TEST_SAVE_WAV:path.join(process.env.TEMP??'.',`mm-protected-take-${Date.now()}.wav`)}})
const results=[],check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??''))}
async function poll(body){for(let n=0;n<50;n++){const value=await app.ev(body);if(value)return value;await wait(100)}return null}
try{
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`);await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`);await wait(2200)
  check('profile lock configured',(await app.ev(`return await window.api.security.setPrimary('','pin','7391')`))?.ok)
  check('profile encryption enabled',(await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  const setup=await app.ev(`await window.api.audio.close();const d=await window.api.audio.debugNull(2);const c=await window.api.audio.rec.configure([[0,1]]);const a=await window.api.audio.rec.track(0,{armed:true});return{d,c,a}`)
  check('actual native stereo capture configured',setup.d?.ok&&setup.c?.ok&&setup.a?.ok,setup)
  if(!setup.d?.ok||!setup.c?.ok||!setup.a?.ok)throw Error('native setup failed')
  if(!await poll(`return !!document.querySelector('[data-testid="rec-start"]')`))throw Error('recorder UI did not receive configured input status')
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click();return true`)
  check('visible Record starts actual native capture',await poll(`return (await window.api.audio.rec.status())?.status?.recording`))
  await app.ev(`return await window.api.audio.debugAdvance(48000)`);await wait(200)
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click();return true`)
  const found=await poll(`const reply=await window.api.audio.rec.recoverable();return reply.takes?.find(t=>t.placementPending&&t.seconds===1)??null`)
  check('normal protected stop keeps complete raw take discoverable',found?.seconds===1&&!found.locked&&found.tracks.every(t=>t.frames===48000&&!t.damaged),found)
  check('protected stop places the take as an encrypted arrangement clip (DAW-CARRY-1b)',await poll(`return document.querySelectorAll('[data-testid="music-clip"]').length>=1`))
  check('completed take has truthful visible recovery label',await poll(`const text=document.querySelector('[data-testid="rec-recover"]')?.textContent;return text?.includes('Recorded audio is kept for recovery')&&text.includes('1.0 s saved')`))
  await app.ev(`document.querySelector('[data-testid="rec-recover"]')?.scrollIntoView({block:'center'});return true`)
  await app.shot(path.join(shotsDir,'codex-completed-recording-recovery.png'))
  await app.shot(path.resolve('docs/help/music/images/completed-recording-recovery.png'))
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click();return true`);await wait(1500)
  const playErr=await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent??null`)
  check('Play of the placed protected clip shows no transport error',!playErr,playErr)
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click();return true`)
  const session=await app.ev(`return await window.api.getSession()`)
  // Same mapping as src/shared/audioPlayback.ts sectionRefs (music clips resolve through section.sources).
  const music=session?.project?.music
  const refs={};const srcRef=new Map((music?.sources??[]).map(s=>[s.id,s.ref]))
  for(const t of music?.tracks??[])if(t.type==='audio')for(const c of t.clips??[])if(c.media.kind==='music'&&srcRef.has(c.media.id))refs[`${c.media.kind}:${c.media.id}`]=srcRef.get(c.media.id)
  check('placed clip resolves to an opaque mmaudio ref',Object.values(refs).length>=1&&Object.values(refs).every(r=>String(r).startsWith('mmaudio:')),Object.values(refs).map(r=>String(r).slice(0,20)))
  const rr=await app.ev(`return await window.api.audio.render.start(${JSON.stringify(music)},${JSON.stringify(refs)},${JSON.stringify({range:{kind:'all',tailSeconds:0},bitDepth:24,dither:'none'})})`,60000)
  let job=null
  for(let i=0;i<120&&rr?.ok;i++){await wait(500);job=(await app.ev(`return await window.api.jobs.list()`)).find(j=>j.id===rr.id);if(job&&['done','failed','cancelled'].includes(job.status))break}
  check('render of the placed protected clip finishes',rr?.ok&&job?.status==='done',job&&{status:job.status,error:job.error})
  await app.restart({graceful:true})
  check('normal window close exits gracefully',app.lastGraceful===true)
  check('normal restart requires explicit profile unlock',(await app.ev(`return await window.api.security.get()`))?.locked)
  check('restart unlock succeeds',(await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  await wait(700)
  const reopened=await app.ev(`return await window.api.audio.rec.recoverable()`)
  check('completed protected raw take survives close/reopen',reopened?.takes?.length===1&&reopened.takes[0].id===found.id&&reopened.takes[0].placementPending&&reopened.takes[0].seconds===1,reopened)
  const kept=await app.ev(`return await window.api.audio.rec.keep(${JSON.stringify(found.id)})`)
  check('explicit Keep exports only encrypted recovered audio',kept?.ok&&kept.files?.length===1&&kept.files.every(file=>file.endsWith('.wav.mmenc')&&existsSync(file)&&!existsSync(file.slice(0,-6))),kept)
  check('only explicit recovery resolution removes listing',(await app.ev(`return await window.api.audio.rec.recoverable()`))?.takes?.length===0)
}catch(error){check('harness completed',false,String(error));await app.shot(path.join(shotsDir,'codex-completed-recording-recovery-failure.png')).catch(()=>{})}
finally{await app.stop()}
function files(root){return readdirSync(root).flatMap(name=>{if(root===app.data&&name==='lockfile')return[];const file=path.join(root,name),stat=lstatSync(file);return stat.isSymbolicLink()?[]:stat.isDirectory()?files(file):[file]})}
const marker=Buffer.alloc(64);for(let n=0;n<8;n++)for(let ch=0;ch<2;ch++)marker.writeFloatLE(nullInputSample(1000+n,ch),(n*2+ch)*4)
let scanned=false,lastError
for(let attempt=0;attempt<30&&!scanned;attempt++)try{const disk=files(app.data);const clear=disk.every(file=>!readFileSync(file).includes(marker));check('no plaintext native audio marker in profile files after process exit',clear,{files:disk.length});scanned=true}catch(error){lastError=String(error);if(!['EBUSY','ENOENT','EPERM'].includes(error.code))break;await wait(100)}
if(!scanned)check('profile plaintext scan completed',false,lastError)
writeFileSync('planning/reports/DAW-D3h-harness.json',JSON.stringify({results},null,2));console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`);process.exit(results.every(r=>r.pass)?0:1)
