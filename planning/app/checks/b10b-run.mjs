// check: oneoff owner=b10b-run retire-after=never
// DAW-B10b in-app checks. Run after `npm run build`:  node planning/app/checks/b10b-run.mjs
//   Journey 1 (music): New Music Project -> add audio x2 -> play -> fader/pan -> Mix as WAV (twice, byte-identical) -> save -> reopen.
//   Journey 2 (video only, flag override ON): app start + video project open + Music Studio never entered -> audio-service spawn counter stays 0.
// The spawn counter is MM_TEST_SPAWN_LOG (src/main/audioIpc.ts, test hooks only): one line per audio-service process spawn.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-b10b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const spawns = (log) => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).length : 0)

// A click on a menu bar item / entry the way fresh.mjs does it.
const menuClick = (app, steps) => app.ev(`
  const w = (ms) => new Promise((r) => setTimeout(r, ms))
  const all = () => [...document.querySelectorAll('button, [role="menuitem"]')]
  const steps = ${JSON.stringify(steps)}
  for (let n = 0; n < steps.length; n++) {
    const el = n === 0 ? all().find((x) => x.textContent.trim() === steps[0]) : all().find((x) => x.getAttribute('role') === 'menuitem' && x.textContent.trim().startsWith(steps[n]))
    if (!el) return { ok: false, why: 'missing ' + steps[n], items: all().filter((x) => x.getAttribute('role') === 'menuitem').map((x) => x.textContent.trim()).slice(0, 40) }
    if (n === 0) { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }
    else { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); el.click() }
    await w(500)
  }
  return { ok: true }`)

// ---------- Journey 1 ----------
const log1 = path.join(dir, 'spawn-j1.log')
const out1 = path.join(dir, 'mix1.wav')
const out2 = path.join(dir, 'mix2.wav')
for (const f of [log1, out1, out2]) rmSync(f, { force: true })
let app = await startFresh({ port: 9378, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SPAWN_LOG: log1, MM_TEST_SAVE_WAV: out1, MM_TEST_SAVEAS_PATH: path.join(dir, 'journey1.montage.json') } })
const state = () => app.ev(`return { clips: [...document.querySelectorAll('[data-testid="music-clip"]')].map((c) => [c.dataset.start, c.dataset.length]), tracks: document.querySelectorAll('[data-testid="arr-header"]').length, strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, playhead: Number(document.querySelector('[data-testid="arr-playhead"]')?.dataset.sample ?? -1), song: document.querySelector('[data-testid="song-info"]')?.textContent ?? null, audio: document.querySelector('[data-testid="audio-status"]')?.textContent ?? null }`)
try {
  await wait(1500)
  rec('J1 spawn count before entering Music Studio is 0', spawns(log1) === 0, spawns(log1))
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.shot(path.join(shotsDir, '165-b10-1-new.png'))
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  for (let i = 0; i < 2; i++) await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  const s0 = await state()
  rec('J1 two clips arranged on tracks', s0.clips.length === 2 && s0.tracks >= 1 && s0.strips === s0.tracks, s0)
  await app.shot(path.join(shotsDir, '165-b10-2-arranged.png'))

  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const a = await state(); await wait(1500); const b = await state()
  rec('J1 play moves the playhead (real engine)', b.playhead > a.playhead, { a: a.playhead, b: b.playhead })
  await app.shot(path.join(shotsDir, '165-b10-3-playing.png'))
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  rec('J1 audio service spawned exactly once', spawns(log1) === 1, spawns(log1))

  // fader + pan on strip 0 (range inputs; committed on pointerup like a gesture)
  const fp = await app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms))
    const strip = document.querySelector('[data-testid="mixer-strip"]')
    const info = [...strip.querySelectorAll('[role="slider"]')].map((r) => ({ label: r.getAttribute('aria-label'), now: r.getAttribute('aria-valuenow') }))
    return { info }`)
  rec('J1 mixer strip exposes fader and pan controls', fp.info.length >= 2, fp.info)
  // Use the project data afterwards to show it stuck: read the music section from the preview engine's project.
  // (a music-only window has no Preview engine, so the state is read from the UI the user sees)
  const readTrack = () => app.ev(`const s = document.querySelector('[data-testid="mixer-strip"]'); const v = (k) => s?.querySelector('[aria-label$="' + k + '"]')?.getAttribute('aria-valuenow') ?? null
    return s ? { volume: v('volume'), pan: v('pan'), readout: s.querySelector('output')?.textContent ?? null, strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, clips: document.querySelectorAll('[data-testid="music-clip"]').length, song: document.querySelector('[data-testid="song-info"]')?.textContent ?? null } : null`)
  const before = await readTrack()
  await app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms))
    const strip = document.querySelector('[data-testid="mixer-strip"]')
    // sliders are keyboard-driven (arrow keys); the gesture is committed once on key-up
    const key = async (el, k, n) => { el.focus(); for (let i = 0; i < n; i++) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); await w(30) } strip.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); await w(400) }
    await key(strip.querySelector('[aria-label$="volume"]'), 'ArrowDown', 8)
    await key(strip.querySelector('[aria-label$="pan"]'), 'ArrowRight', 10)
    return true`)
  const after = await readTrack()
  rec('J1 fader/pan changes reach the project', before && after && before.volume !== after.volume && before.pan !== after.pan, { before, after })
  await app.shot(path.join(shotsDir, '165-b10-4-mixed.png'))

  // Mix as WAV x2 (the save dialog is answered by MM_TEST_SAVE_WAV; the second run needs a restart of the app to change the path, so we render the same path twice and compare copies)
  const m1 = await menuClick(app, ['File', 'Export▸', 'Mix as WAV'])
  if (!m1.ok) rec('J1 File > Mix as WAV opens', false, m1)
  else {
    await app.ev(`await new Promise((r) => setTimeout(r, 600)); document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 6000)); return true`)
    const ok1 = existsSync(out1) && statSync(out1).size > 44
    rec('J1 Mix as WAV wrote a file', ok1, ok1 ? { bytes: statSync(out1).size, riff: readFileSync(out1).subarray(0, 4).toString() } : m1)
    if (ok1) {
      const first = readFileSync(out1)
      const keep = path.join(dir, 'mix1-copy.wav'); writeFileSync(keep, first)
      const t1 = statSync(out1).mtimeMs
      await menuClick(app, ['File', 'Export▸', 'Mix as WAV'])
      await app.ev(`await new Promise((r) => setTimeout(r, 600)); document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 6000)); return true`)
      const second = readFileSync(out1)
      rec('J1 second render is byte-identical to the first (file rewritten)', first.equals(second) && statSync(out1).mtimeMs > t1, { bytes: second.length, rewritten: statSync(out1).mtimeMs > t1 })
    }
    await app.shot(path.join(shotsDir, '165-b10-5-rendered.png'))
  }

  // save + reopen
  const file = path.join(dir, 'journey1.montage.json')
  rmSync(file, { force: true })
  const pre = await readTrack()
  // Save button; the Save As dialog is answered by MM_TEST_SAVEAS_PATH (test hook)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Save'); b?.click(); await new Promise((r) => setTimeout(r, 2500)); return !!b`)
  rec('J1 project saved', existsSync(file), existsSync(file) ? statSync(file).size : null)
  let openErr = null
  try { await app.open(file) } catch (e) { openErr = String(e).slice(0, 200) }
  await wait(3000)
  const post = await readTrack()
  rec('J1 reopened project has identical tracks, clips, volume, pan, tempo', pre && post && JSON.stringify(pre) === JSON.stringify(post), { pre, post, openErr })
  const ws = await app.ev(`return { musicWorkspace: !!document.querySelector('[data-testid="music-workspace"]'), clips: document.querySelectorAll('[data-testid="music-clip"]').length }`)
  rec('J1 reopen shows the Music Studio with the clips', ws.musicWorkspace && ws.clips === 2, ws)
  await app.shot(path.join(shotsDir, '165-b10-6-reopened.png'))
} catch (e) {
  rec('J1 script error', false, String(e))
}
await app.stop()

// ---------- Journey 2: video only, flag override ON ----------
const log2 = path.join(dir, 'spawn-j2.log')
rmSync(log2, { force: true })
await wait(1500)
app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_SPAWN_LOG: log2 } })
try {
  await wait(2000)
  rec('J2 app started with the flag on: 0 spawns at startup', spawns(log2) === 0, spawns(log2))
  const file = await app.makeProject({ name: 'j2', resolution: '1280x720', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(2000)
  const v = await app.ev(`return { preview: !!window.__mmPreview, panels: window.__mmPreview?.project?.arrangement?.scenes?.[0]?.panels?.length ?? 0, musicWorkspace: !!document.querySelector('[data-testid="music-workspace"]'), music: window.__mmPreview?.project?.music ?? null }`)
  rec('J2 video project open, no music workspace, no music section', v.preview && v.panels === 1 && !v.musicWorkspace && !v.music, v)
  await app.shot(path.join(shotsDir, '165-b10-7-video.png'))
  // an edit + export path: the existing H1 compare exports the project with FFmpeg and checks the frame
  const c = await app.compare({ t: 1.0, region: { x: 0, y: 0, w: 1, h: 1 }, tag: 'b10b' })
  rec('J2 video export matches Preview (flag on)', c.meanAbsDiff < 3, { meanAbsDiff: c.meanAbsDiff, maxDiff: c.maxDiff, exportFile: c.exportFile })
  rec('J2 spawn counter still 0 after open, edit view and export', spawns(log2) === 0, spawns(log2))
} catch (e) {
  rec('J2 script error', false, String(e))
}
await app.stop()
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).map((r) => r.name) }))
