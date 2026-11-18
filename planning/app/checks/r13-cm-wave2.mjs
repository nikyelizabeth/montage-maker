// check: oneoff owner=R13-CM-wave2 retire-after=never
// R13-CM-wave2 cp1a: CM-4 music-driven effects (hits lane) in the Combined timeline. Isolated data (startFresh),
// musicStudio flag on, no audio hardware.
// Project: one 30 s scene, footage 0-10 s and 16-30 s (a 6 s black filler), sections Intro 0-12 / Chorus 12-30, a 120 BPM
// song (30 s wav: quiet bed with short loud bursts on beats at 4, 7, 12, 18, 21, 24.5 s).
// 1. Hits toggle shows the lane with a mark at each burst; 2. a click switches a hit off (Apply count drops), All on
// restores; 3. Where = Chorus counts only chorus hits; 4. Apply puts Zoom (pulse zoom) on the picture at each hit: clips
// split there, the new joins carry the transition, the hit on the filler is skipped; Ctrl+Z undoes it in one step.
// Shots: Mirage + Light, 1366x768.
// Run: node planning/app/checks/r13-cm-wave2.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = '1366x768'
const BURSTS = [4, 7, 12, 18, 21, 24.5]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 700)) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-cmw2-'))
const wav = path.join(dir, 'song.wav')
{
  const sr = 48000
  const frames = sr * 30
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const lv = BURSTS.some((b) => t >= b && t < b + 0.1) ? 0.95 : 0.25
    const v = Math.round(Math.sin(2 * Math.PI * 110 * t) * lv * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9574, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
const hits = () => app.ev(`return { times: [...document.querySelectorAll('[data-testid="mv-hit"]')].map((b) => +b.dataset.t), off: [...document.querySelectorAll('[data-testid="mv-hit"]')].filter((b) => b.getAttribute('aria-pressed') === 'false').length, apply: document.querySelector('[data-testid="mv-hits-apply"]')?.textContent ?? null, note: document.querySelector('[data-testid="mv-assist-note"]')?.textContent ?? null }`)
const clips = () => app.ev(`return window.__mmPreview.project.arrangement.scenes[0].panels[0].clips.map((c) => ({ start: c.start, duration: c.duration, src: c.sourceId, tx: c.effects?.transition?.value?.options?.[0]?.kind ?? null }))`)
const setSelect = (testId, value) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, ${JSON.stringify(value)}); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return [...sel.options].map((o) => o.value + '=' + o.textContent)`)
const setTheme = (skin) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return r.dataset.theme`)
const near = (list, t) => list.some((x) => Math.abs(x - t) <= 0.1)

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'CmWave2', resolution: '1280x720', fps: 30, sceneLength: 30, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  const p0 = project.arrangement.scenes[0].panels[0]
  const c0 = p0.clips[0]
  p0.clips = [{ ...c0, id: 'h1p0.0', start: 0, duration: 10 }, { ...c0, id: 'h1p0.f', sourceId: null, start: 10, duration: 6 }, { ...c0, id: 'h1p0.1', start: 16, duration: 14 }]
  project.arrangement.markers = [
    { id: 'mk1', t: 0, end: 12, name: 'Intro', color: '#3a7bd5' },
    { id: 'mk2', t: 12, end: 30, name: 'Chorus', color: '#d53a7b' }
  ]
  const sr = 48000
  project.music = {
    version: 1, sampleRate: sr, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: 0 }, markers: [],
    sources: [{ id: 'src1', ref: wav, name: 'song.wav', duration: 30, channels: 2, sampleRate: sr }],
    tracks: [{ id: 'trk1', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'mc1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 30 * sr, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
  }
  const file = path.join(dir, 'cmwave2.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)

  await studio('combined', '3')
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); return true`)
  // Cuts off so the ghost markers do not hide the hit marks in the shot.
  await poll(`return document.querySelector('[data-testid="mv-hits-toggle"]') ? true : null`, 20000)
  await app.ev(`document.querySelector('[data-testid="mv-assist-cuts"]').click(); document.querySelector('[data-testid="mv-hits-toggle"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await poll(`return document.querySelectorAll('[data-testid="mv-hit"]').length >= ${BURSTS.length} ? true : null`, 20000)
  const h1 = await hits()
  check('1. hits lane: a mark at every burst (±0.1 s), Apply counts them', BURSTS.every((b) => near(h1.times, b)) && /^Apply \((\d+)\)$/.test(h1.apply ?? '') && +h1.apply.match(/\d+/)[0] === h1.times.length, h1)
  await app.shot(path.join(shotsDir, `r13-cmwave2-mirage-${size}.png`))

  const t7 = h1.times.find((t) => Math.abs(t - 7) <= 0.1)
  await app.ev(`document.querySelector('[data-testid="mv-hit"][data-t="${t7}"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const h2 = await hits()
  const restore = await app.ev(`return !!document.querySelector('[data-testid="mv-hits-restore"]')`)
  check('2a. clicking a hit switches it off: Apply count drops by one, "All on" appears', h2.off === 1 && h2.apply === `Apply (${h1.times.length - 1})` && restore, h2)
  await app.ev(`document.querySelector('[data-testid="mv-hits-restore"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const h3 = await hits()
  check('2b. All on switches it back on', h3.off === 0 && h3.apply === h1.apply, h3)

  const opts = await setSelect('mv-hits-where', '12.000')
  const h4 = await hits()
  const chorus = h1.times.filter((t) => t >= 12 && t < 30).length
  check('3. Where = Chorus: Apply counts only the chorus hits', h4.apply === `Apply (${chorus})`, { opts, apply: h4.apply, chorus })

  const before = await clips()
  await app.ev(`document.querySelector('[data-testid="mv-hits-apply"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  const after = await clips()
  const h5 = await hits()
  const onFootage = h1.times.filter((t) => t >= 16 && t < 30)
  const joins = after.filter((c) => c.tx === 'pulseZoom').map((c) => c.start)
  check(
    '4a. Apply: clips split at each chorus hit over footage, each new join carries the pulse zoom, the filler hit is skipped, total length kept',
    after.length === before.length + onFootage.length && onFootage.every((t) => near(joins, t)) && /Zoom on \d+ hits? · 1 without footage skipped/.test(h5.note ?? '') && Math.abs(after.reduce((n, c) => n + c.duration, 0) - 30) < 0.05,
    { before: before.length, after, note: h5.note, onFootage }
  )
  await app.shot(path.join(shotsDir, `r13-cmwave2-applied-mirage-${size}.png`))
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  const undone = await clips()
  check('4b. Ctrl+Z undoes Apply in one step', undone.length === before.length && undone.every((c) => c.tx === null), undone)

  await setSelect('mv-hits-where', 'all')
  const theme = await setTheme('light')
  await wait(800)
  await app.shot(path.join(shotsDir, `r13-cmwave2-light-${size}.png`))
  check('light theme shot taken', theme !== null, { theme })
  writeFileSync(path.join(shotsDir, 'r13-cm-wave2.json'), JSON.stringify({ h1, h4, after }, null, 2))
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
