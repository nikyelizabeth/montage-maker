// check: oneoff owner=codex-protected-take-placement retire-after=never
import { startFresh,wait,shotsDir } from './lib/fresh.mjs'
import {readdirSync,lstatSync,readFileSync,writeFileSync} from 'node:fs'
import path from 'node:path'
// Inlined from src/shared/audioProtocol.ts nullInputSample (plain node cannot import named exports from that .ts).
const nullInputSample=(n,ch)=>(((n*7+ch*13)%2048)-1024)/2048
const app=await startFresh({port:9398,env:{MM_FLAG_MUSIC_STUDIO:'1',MM_ENABLE_LOCK:'1',MM_TEST_WINDOW_SIZE:'1280x800'}})
const results=[],check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??''))}
async function poll(body){for(let n=0;n<50;n++){const value=await app.ev(body);if(value)return value;await wait(100)}return null}
try{
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`);await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`);await wait(2200)
  check('profile lock configured',(await app.ev(`return await window.api.security.setPrimary('','pin','7391')`))?.ok)
  check('profile encryption enabled',(await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  const setup=await app.ev(`await window.api.audio.close();const d=await window.api.audio.debugNull(2);const c=await window.api.audio.rec.configure([[0,1]]);const a=await window.api.audio.rec.track(0,{armed:true});return{d,c,a}`)
  check('native stereo capture configured',setup.d?.ok&&setup.c?.ok&&setup.a?.ok,setup)
  if(!setup.d?.ok||!setup.c?.ok||!setup.a?.ok)throw Error('native setup failed')
  if(!await poll(`return !!document.querySelector('[data-testid="rec-start"]')`))throw Error('recorder UI missing')
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click();return true`)
  check('Record starts native capture',await poll(`return (await window.api.audio.rec.status())?.status?.recording`))
  await app.ev(`return await window.api.audio.debugAdvance(48000)`);await wait(200)
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click();return true`)
  const placed=await poll(`return document.querySelectorAll('[data-testid="music-clip"]').length>=1`)
  check('protected take is placed as an arrangement clip',placed,placed?'':await app.ev(`return (document.querySelector('[data-testid="rec-panel"]')||document.body).innerText.slice(0,1500)`))
  const wave=await poll(`return document.querySelector('[data-testid="clip-wave"]')?.getAttribute('data-state')==='ready'`)
  check('clip waveform peaks decode from the encrypted ref',wave)
  await app.ev(`document.querySelector('[data-testid="music-clip"]')?.scrollIntoView({block:'center'});return true`)
  await app.shot(path.join(shotsDir,'codex-protected-take-placement.png'))
  await app.shot(path.resolve('docs/help/music/images/protected-take-placement.png'))
  await wait(1500)
  await app.restart({graceful:true})
  check('restart requires unlock',(await app.ev(`return await window.api.security.get()`))?.locked)
  check('unlock succeeds',(await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  await wait(1200)
  const after=await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
  check('clip present after reopen (project state)',after>=1,{after})
}catch(error){check('harness completed',false,String(error));await app.shot(path.join(shotsDir,'codex-protected-take-placement-failure.png')).catch(()=>{})}
finally{await app.stop()}
function files(root){return readdirSync(root).flatMap(name=>{if(root===app.data&&name==='lockfile')return[];const file=path.join(root,name),stat=lstatSync(file);return stat.isSymbolicLink()?[]:stat.isDirectory()?files(file):[file]})}
const marker=Buffer.alloc(64);for(let n=0;n<8;n++)for(let ch=0;ch<2;ch++)marker.writeFloatLE(nullInputSample(1000+n,ch),(n*2+ch)*4)
let scanned=false,lastError
for(let attempt=0;attempt<30&&!scanned;attempt++)try{const disk=files(app.data);check('no plaintext audio marker in profile files',disk.every(f=>!readFileSync(f).includes(marker)),{files:disk.length});scanned=true}catch(error){lastError=String(error);if(!['EBUSY','ENOENT','EPERM'].includes(error.code))break;await wait(100)}
if(!scanned)check('plaintext scan completed',false,lastError)
writeFileSync('planning/reports/DAW-CARRY-1b-harness.json',JSON.stringify({results},null,2));console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`);process.exit(results.every(r=>r.pass)?0:1)
