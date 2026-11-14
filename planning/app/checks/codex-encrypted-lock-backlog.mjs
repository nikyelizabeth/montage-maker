// check: oneoff owner=codex-encrypted-lock-backlog retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { readdirSync, lstatSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { nullInputSample } from '../../../src/shared/audioProtocol.ts'
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
function files(root) { return readdirSync(root).flatMap(name => {
  if(root===app.data && name==='lockfile') { console.log('transient root singleton lock metadata excluded'); return [] }
  const file = path.join(root, name), stat = lstatSync(file)
  if(stat.isSymbolicLink()) { console.log('non-payload symlink not followed', path.relative(app.data,file)); return [] }
  return stat.isDirectory() ? files(file) : [file]
}) }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`); await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`); await wait(1800)
  check('lock configured', (await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))?.ok)
  check('profile encryption enabled', (await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  const start = await app.ev(`await window.api.audio.close(); const d=await window.api.audio.debugNull(2); const c=await window.api.audio.rec.configure([[0,1]]); const a=await window.api.audio.rec.track(0,{armed:true}); const s=await window.api.audio.rec.start(); return {d,c,a,s}`)
  check('real native test-hook capture starts', start.d.ok && start.c.ok && start.a.ok && start.s.ok, start.s)
  // One evaluation: do not give the40ms main pump a deliberate settling interval before locking.
  const before = Date.now()
  await app.ev(`const advanced=await window.api.audio.debugAdvance(48000); await window.api.security.lock(); return advanced`)
  console.log('advance-to-lock evaluation ms', Date.now()-before)
  await wait(1600)
  check('locked state reached', await app.ev(`return (await window.api.security.get()).locked`))
  check('recoverable takes are inaccessible while locked', await app.ev(`try { const r=await window.api.audio.rec.recoverable(); return r.ok===false || r.takes?.length===0 } catch { return true }`))
  check('unlock succeeds', (await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  await wait(600)
  const recovery = await app.ev(`return await window.api.audio.rec.recoverable()`)
  check('entire one-second stereo backlog is recoverable after lock', recovery?.ok && recovery.takes?.length===1 && recovery.takes[0].seconds===1 && !recovery.takes[0].locked && recovery.takes[0].tracks.every(t => t.frames===48000 && !t.damaged), recovery)
  await app.ev(`return await window.api.audio.debugNull(2)`)
  const status = await app.ev(`return await window.api.audio.rec.status()`)
  check('capture does not restart after unlock', status?.status?.recording===false, status)
  check('recovery action appears after unlock without restarting the app', await app.ev(`return !!document.querySelector('[data-testid="rec-recover-keep"]') && document.querySelector('[data-testid="rec-recover"]')?.textContent.includes('1.0 s saved')`))
  await app.ev(`document.querySelector('[data-testid="rec-recover"]')?.scrollIntoView({block:'center'}); return true`)
  await app.shot(path.join(shotsDir,'codex-encrypted-lock-backlog.png'))
} catch(error) { check('harness completed',false,String(error)); await app.shot(path.join(shotsDir,'codex-encrypted-lock-backlog-failure.png')).catch(()=>{}) }
finally { await app.stop() }
const marker = Buffer.alloc(64)
for(let n=0;n<8;n++)for(let ch=0;ch<2;ch++)marker.writeFloatLE(nullInputSample(1000+n,ch),(n*2+ch)*4)
const disk = files(app.data)
check('no native plaintext sample block in isolated profile files after process exit releases browser locks', disk.every(file => !readFileSync(file).includes(marker)), { files: disk.length })
writeFileSync('planning/reports/DAW-D3d-harness.json',JSON.stringify({results},null,2))
console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`)
process.exit(results.every(r=>r.pass)?0:1)
