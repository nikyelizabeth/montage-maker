// check: oneoff owner=c11-forcequit retire-after=never
// DAW-C11 in-app check: record on the manual null clock (test-hooks IPC audio:debugNull / audio:debugAdvance), force-quit the whole
// app in the middle of the take (taskkill /F, as fresh.mjs `open` does), start it again and recover the take from the banner.
// Run after `npm run build`:  node planning/app/checks/c11-forcequit.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-c11')
mkdirSync(dir, { recursive: true })
const file = path.join(dir, 'c11.montage.json')
rmSync(file, { force: true })
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const sample = (n, ch) => (((n * 7 + ch * 13) % 2048) - 1024) / 2048

const app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SAVEAS_PATH: file } })
try {
  await wait(1500)
  const dbg = await app.ev(`return await window.api.audio.debugNull(2)`)
  rec('test null clock with a 2-channel input opened', dbg?.ok === true, dbg)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  // The project must exist on disk to be reopened after the kill.
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Save'); b?.click(); await new Promise((r) => setTimeout(r, 2500)); return !!b`)
  rec('project saved', existsSync(file))
  // The engine may have been reopened by the music workspace: make sure the test clock is the open one.
  await app.ev(`return await window.api.audio.close()`) // the workspace opened the real output device; the test clock replaces it
  const dbg2 = await app.ev(`return await window.api.audio.debugNull(2)`)
  console.log('second debugNull', JSON.stringify(dbg2), JSON.stringify(await app.ev(`return await window.api.audio.rec.status()`)))
  const cfg = await app.ev(`const c = await window.api.audio.rec.configure([[0, 1]]); const t = await window.api.audio.rec.track(0, { armed: true }); return { c, t: t.ok }`)
  rec('one stereo recording track configured and armed', cfg?.c?.ok === true && cfg?.t === true, cfg?.c?.error)
  await wait(900)
  const ui = await app.ev(`return { strips: document.querySelectorAll('[data-testid="rec-strip"]').length, start: !!document.querySelector('[data-testid="rec-start"]'), disabled: document.querySelector('[data-testid="rec-start"]')?.disabled }`)
  rec('record strip and button are shown and enabled', ui.strips === 1 && ui.start && ui.disabled === false, ui)
  await app.shot(path.join(shotsDir, 'c11-1-armed.png'))
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  for (let i = 0; i < 3; i++) { await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(250) }
  await wait(1500) // everything queued reaches the disk (each block is flushed before the next is pulled)
  const running = await app.ev(`const s = await window.api.audio.rec.status(); return { rec: s.status?.recording, frames: s.status?.tracks?.[0]?.recordedFrames }`)
  rec('recording is running with 3 s captured', running.rec === true && running.frames === 144000, running)
  await app.shot(path.join(shotsDir, 'c11-2-recording.png'))

  // Force quit in the middle of the take, start again on the project.
  let openErr = null
  try { await app.open(file) } catch (e) { openErr = String(e).slice(0, 160) }
  await wait(2500)
  const banner = await app.ev(`const el = document.querySelector('[data-testid="rec-recover"]'); return el ? { text: el.textContent.slice(0, 200), takes: document.querySelectorAll('[data-testid="rec-recover-take"]').length } : null`)
  rec('after the force quit the interrupted recording is offered for recovery', !!banner && banner.takes === 1 && /3\.0 s saved/.test(banner.text), { banner, openErr })
  await app.shot(path.join(shotsDir, 'c11-3-recover-banner.png'))

  await app.ev(`document.querySelector('[data-testid="rec-recover-keep"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const gone = await app.ev(`return !document.querySelector('[data-testid="rec-recover"]')`)
  rec('keeping the recovered audio clears the banner', gone === true)
  await app.shot(path.join(shotsDir, 'c11-4-kept.png'))
  const keptDir = path.join(app.data, 'recovered-takes')
  const wavs = existsSync(keptDir) ? readdirSync(keptDir).filter((f) => f.endsWith('.wav')) : []
  rec('one WAV per track was written', wavs.length === 1, wavs)
  if (wavs.length === 1) {
    const wav = readFileSync(path.join(keptDir, wavs[0]))
    const at = wav.indexOf(Buffer.from('data'))
    const size = wav.readUInt32LE(at + 4)
    const frames = size / 8
    let exact = true
    for (let n = 0; n < Math.min(frames, 5000) && exact; n++) exact = wav.readFloatLE(at + 8 + n * 8) === sample(n, 0) && wav.readFloatLE(at + 12 + n * 8) === sample(n, 1)
    rec('the recovered audio holds the flushed frames bit-exact (3 s, no gap)', frames === 144000 && exact, { frames, exact })
  }
} catch (e) {
  rec('check ran to the end', false, String(e).slice(0, 300))
} finally {
  await app.stop()
}
const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
