// check: oneoff owner=codex-project-forget-recording retire-after=never
// Actual isolated Electron/native key-revocation regression; no physical-device claim.
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { readFileSync, writeFileSync, readdirSync, lstatSync } from 'node:fs'
import path from 'node:path'
import { Keyring } from '../../../src/main/keyring.ts'
import { sealProject } from '../../../src/main/projectFile.ts'
import { RecordingStore } from '../../../src/main/recordingStore.ts'
import { nullInputSample } from '../../../src/shared/audioProtocol.ts'
import { emptyMusicSection } from '../../../src/shared/music/model.ts'

const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const ring = new Keyring(); ring.setKdf({ N: 1024, r: 8, p: 1 })
const results = [], password = 'Isolated-recording-project-7391!'
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
let secret
try {
  const file = await app.makeProject({ name: 'forget-recording', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(file, 'utf8'))
  project.music = emptyMusicSection()
  writeFileSync(file, JSON.stringify(project))
  await app.open(file)
  await app.ev(`const direct=document.querySelector('[data-studio="music"]'); if(direct) direct.click(); else { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise(r=>setTimeout(r,200)); [...document.querySelectorAll('[role^="menuitem"],button')].find(e=>e.textContent.trim()==='Music Studio')?.click() } return true`)
  await wait(2200)
  check('actual Music Studio inputs mounted',await app.ev(`return !!document.querySelector('[data-testid="rec-inputs"]')`))
  const made = await ring.create('project', password)
  secret = Buffer.from(ring.keyFor(made.record.id, 'project'))
  writeFileSync(file, JSON.stringify(sealProject(secret, made.record, project)))
  const unlock = async () => app.ev(`await window.api.openRecent(${JSON.stringify(file)}); return await window.api.project.unlockFile(${JSON.stringify(file)},${JSON.stringify(password)})`)
  const opened = await unlock()
  check('independent protected fixture unlocks in actual main keyring', opened?.protection?.id === made.record.id, opened?.error)
  if(opened?.protection?.id !== made.record.id) throw Error('protected fixture did not unlock: '+JSON.stringify(opened))
  const setup = await app.ev(`await window.api.audio.close(); const d=await window.api.audio.debugNull(2); const c=await window.api.audio.rec.configure([[0,1]]); const a=await window.api.audio.rec.track(0,{armed:true}); return {d,c,a}`)
  check('actual native recorder configured', setup.d.ok && setup.c.ok && setup.a.ok,setup)
  if(!setup.d.ok || !setup.c.ok || !setup.a.ok) throw Error('native fixture configuration failed')
  const record = async () => app.ev(`return await window.api.audio.rec.start()`)
  check('protected backlog capture starts', (await record()).ok)
  await app.ev(`await window.api.audio.debugAdvance(48000); await window.api.project.forget(${JSON.stringify(made.record.id)}); return true`)
  await wait(500)
  const scan = new RecordingStore(path.join(app.data, 'recordings'), () => ({ protected: true, domain: made.record.id, key: () => secret }), domain => domain === made.record.id ? secret : null)
  const takes = await scan.scan()
  const audio = takes[0] && await scan.readTrack(takes[0].id, 0)
  let exact = audio?.samples.length === 96000
  for (let n=0;n<48000 && exact;n++) for(let ch=0;ch<2;ch++) if(audio.samples[n*2+ch] !== nullInputSample(n,ch)) { exact=false; break }
  check('forget drains entire queued second before dropping its project key', exact, { frames: audio?.frames, samples: audio?.samples.length, problems: takes[0]?.problems })
  const status = await app.ev(`return await window.api.audio.rec.status()`)
  check('forget leaves capture stopped', status?.status?.recording === false, status)
  const locked = await app.ev(`return await window.api.audio.rec.recoverable()`)
  check('take is inaccessible in app after key removal', locked?.ok && locked.takes?.length===1 && locked.takes[0].locked, locked)
  await wait(600)
  check('project close has a truthful visible recovery notice', await app.ev(`return document.body.innerText.includes('A project was closed or locked')`))
  check('locked recovery hides unavailable duration and names project or profile protection',await app.ev(`const text=document.querySelector('[data-testid="rec-recover"]')?.textContent; return text?.includes('original project or profile') && !text?.includes('0.0 s saved')`))
  await app.ev(`document.querySelector('[data-testid="rec-recover"]')?.scrollIntoView({block:'center'}); return true`)
  await app.shot(path.join(shotsDir,'codex-project-forget-recording.png'))
  await app.shot(path.resolve('docs/help/music/images/recording-project-key-removal.png'))
  check('same project can be explicitly unlocked again', (await unlock())?.protection?.id === made.record.id)
  const recovery = await app.ev(`return await window.api.audio.rec.recoverable()`)
  check('unlock exposes complete retained take without resuming recording', recovery?.takes?.[0]?.seconds===1 && !recovery.takes[0].locked, recovery)
  // Make the mutable current audio domain differ from the writer domain, as a project switch does.
  check('second protected capture starts', (await record()).ok)
  const plain = path.join(app.data,'plain-next.montage.json'); writeFileSync(plain,JSON.stringify(project))
  await app.ev(`await window.api.saveProject(${JSON.stringify(project)},{filePath:${JSON.stringify(plain)}}); return true`)
  // Open via existing recent registration is unnecessary: test save path can be opened by project menu only.
  // session:set is the normal post-switch boundary and also changes current audio protection domain.
  await app.ev(`await window.api.audio.debugAdvance(24000); await window.api.setSession({version:1,project:${JSON.stringify(project)},filePath:${JSON.stringify(plain)},dirty:false,protection:null}); await window.api.project.lock(${JSON.stringify(made.record.id)}); return true`)
  const afterSwitch=await scan.scan(), second=afterSwitch.find(t=>t.id!==takes[0].id)
  const secondAudio=second && await scan.readTrack(second.id,0)
  check('locking old writer domain after switch drains before key destruction', secondAudio?.samples.length===48000,{samples:secondAudio?.samples.length,problems:second?.problems})
  await unlock(); await app.ev(`await window.api.audio.debugNull(2); await window.api.audio.rec.configure([[0,1]]); await window.api.audio.rec.track(0,{armed:true}); return true`)
  const race=await app.ev(`const start=window.api.audio.rec.start(); const forget=window.api.project.forget(${JSON.stringify(made.record.id)}); const denied=window.api.audio.rec.start(); const values=await Promise.all([start,forget,denied]); return {values,status:await window.api.audio.rec.status()}`)
  check('pending start settles before forget completes and never remains recording', race.values[0]?.ok && race.status?.status?.recording===false,race)
  check('new start during project key-removal barrier is refused', race.values[2]?.ok===false,race.values[2])
} catch(error) { check('harness completed',false,String(error)); await app.shot(path.join(shotsDir,'codex-project-forget-recording-failure.png')).catch(()=>{}) }
finally { await app.stop(); ring.lockAll() }
function files(root) { return readdirSync(root).flatMap(name=> { if(root===app.data && name==='lockfile') return []; const file=path.join(root,name), stat=lstatSync(file); return stat.isSymbolicLink()?[]:stat.isDirectory()?files(file):[file] }) }
const marker=Buffer.alloc(64); for(let n=0;n<8;n++)for(let ch=0;ch<2;ch++)marker.writeFloatLE(nullInputSample(1000+n,ch),(n*2+ch)*4)
const disk=files(app.data)
check('protected native samples never persist plaintext in isolated data',disk.every(file=>!readFileSync(file).includes(marker)),{files:disk.length})
secret?.fill(0)
writeFileSync('planning/reports/DAW-D3f-harness.json',JSON.stringify({results},null,2))
console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`)
process.exit(results.every(r=>r.pass)?0:1)
