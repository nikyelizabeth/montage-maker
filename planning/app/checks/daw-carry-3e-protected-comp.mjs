// check: oneoff owner=daw-carry-3e-protected-comp retire-after=never
// DAW-CARRY-3e protected-profile check: an encrypted recorded take (debug null device, lock + profile encryption) gets two takes and a
// comp over its second half in the music section handed to the playback sync and to Mix as WAV. The sync must load the take source
// through the existing mmaudio handle path, the render job must finish with ONLY an encrypted .mmenc output, and no plaintext audio
// marker may appear in the profile files. (The WAV content of the comp is proven unprotected in daw-carry-3e-comp-play-render.mjs.)
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3e-protected-comp.mjs after `npm run build`.
import { startFresh, wait } from './lib/fresh.mjs'
import { readdirSync, lstatSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
const nullInputSample = (n, ch) => (((n * 7 + ch * 13) % 2048) - 1024) / 2048
const outWav = path.join(process.env.TEMP ?? '.', `mm-carry3e-protected-${Date.now()}.wav`)
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: outWav } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body) { for (let n = 0; n < 50; n++) { const v = await app.ev(body); if (v) return v; await wait(100) } return null }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`); await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`); await wait(2200)
  check('profile lock configured', (await app.ev(`return await window.api.security.setPrimary('','pin','7391')`))?.ok)
  check('profile encryption enabled', (await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  const setup = await app.ev(`await window.api.audio.close();const d=await window.api.audio.debugNull(2);const c=await window.api.audio.rec.configure([[0,1]]);const a=await window.api.audio.rec.track(0,{armed:true});return{d,c,a}`)
  check('native stereo capture configured', setup.d?.ok && setup.c?.ok && setup.a?.ok, setup)
  if (!setup.d?.ok || !setup.c?.ok || !setup.a?.ok) throw Error('native setup failed')
  if (!await poll(`return !!document.querySelector('[data-testid="rec-start"]')`)) throw Error('recorder UI missing')
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click();return true`)
  check('Record starts native capture', await poll(`return (await window.api.audio.rec.status())?.status?.recording`))
  await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(200)
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click();return true`)
  check('protected take is placed as an arrangement clip', await poll(`return document.querySelectorAll('[data-testid="music-clip"]').length>=1`))
  const session = await app.ev(`return await window.api.getSession()`)
  // the recorded take lands a moment after the clip appears; read the session until its source is there
  let music = null
  for (let i = 0; i < 40 && !music?.sources?.length; i++) { music = JSON.parse(JSON.stringify((await app.ev(`return await window.api.getSession()`))?.project?.music ?? null)); if (!music?.sources?.length) await wait(250) }
  if (!music?.sources?.length) throw Error('no music source in session: ' + JSON.stringify(Object.keys(music ?? session?.project ?? {})))
  const src = music.sources[0]
  const sr = music.sampleRate
  const trackId = music.tracks.find((t) => t.type === 'audio').id
  music.takes = [
    { id: 'tk1', sourceId: src.id, sourceStart: 0, start: 0, length: sr / 2 },
    { id: 'tk2', sourceId: src.id, sourceStart: sr / 2, start: sr / 2, length: sr / 2 }
  ]
  music.takeLanes = [{ id: 'lane1', trackId, takeIds: ['tk1', 'tk2'] }]
  music.comps = [{ id: 'comp1', trackId, regions: [{ takeId: 'tk2', start: sr / 2, end: sr }], fadeLength: 0, fadeCurve: 'linear' }]
  const refs = { [`music:${src.id}`]: src.ref }
  check('take source resolves to an opaque mmaudio ref', String(src.ref).startsWith('mmaudio:'), String(src.ref).slice(0, 12))
  const sync = await app.ev(`return await window.api.audio.playback.sync(${JSON.stringify(music)},${JSON.stringify(refs)})`, 60000)
  check('playback sync of the comped section loads the protected take source and reports nothing missing', sync?.ok && (sync.loaded ?? []).includes(`music:${src.id}`) && !(sync.missing ?? []).length && !(sync.failed ?? []).length, sync)
  const rr = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(music)},${JSON.stringify(refs)},${JSON.stringify({ range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' })})`, 60000)
  let job = null
  for (let i = 0; i < 120 && rr?.ok; i++) { await wait(500); job = (await app.ev(`return await window.api.jobs.list()`)).find((j) => j.id === rr.id); if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break }
  check('render of the comped protected section finishes', rr?.ok && job?.status === 'done', job && { status: job.status, error: job.error })
  check('only an encrypted .mmenc output exists (no plaintext WAV)', existsSync(`${outWav}.mmenc`) ? !existsSync(outWav) : existsSync(outWav.replace(/\.wav$/, '.wav.mmenc')) && !existsSync(outWav), { enc: existsSync(`${outWav}.mmenc`), plain: existsSync(outWav) })
  await wait(1500)
  await app.restart({ graceful: true })
} catch (error) { check('harness completed', false, String(error)) } finally { await app.stop() }
function files(root) { return readdirSync(root).flatMap((name) => { if (root === app.data && name === 'lockfile') return []; const f = path.join(root, name), st = lstatSync(f); return st.isSymbolicLink() ? [] : st.isDirectory() ? files(f) : [f] }) }
const marker = Buffer.alloc(64); for (let n = 0; n < 8; n++) for (let ch = 0; ch < 2; ch++) marker.writeFloatLE(nullInputSample(1000 + n, ch), (n * 2 + ch) * 4)
let scanned = false, lastError
for (let attempt = 0; attempt < 30 && !scanned; attempt++) try { const disk = files(app.data); check('no plaintext audio marker in profile files', disk.every((f) => !readFileSync(f).includes(marker)), { files: disk.length }); scanned = true } catch (error) { lastError = String(error); if (!['EBUSY', 'ENOENT', 'EPERM'].includes(error.code)) break; await wait(100) }
if (!scanned) check('plaintext scan completed', false, lastError)
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
