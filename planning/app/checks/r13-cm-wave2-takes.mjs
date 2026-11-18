// check: oneoff owner=R13-CM-wave2 retire-after=never
// R13-CM-wave2 cp1b: CM-3 multicam performance takes in the Combined timeline. Isolated data (startFresh), musicStudio
// flag on, no audio hardware.
// Project: one 30 s scene with an empty video track (a filler only), a 120 BPM song (30 s wav: quiet bed with irregular
// loud bursts). Two takes made with ffmpeg from the same song: take A = song 5-30 s (offset +5 s), take B = 2 s of
// silence then the whole song (32 s, offset -2 s).
// 1. Takes toggle shows the toolbar; both takes are added; Sync finds both (angle buttons enabled).
// 2. Build angles: the first take is laid in sync (filler 0-5 s, take A from 5 s at in 0) with take B stacked at in ~7 s.
// 3. Playhead at 12.3 s, snap On the beat, angle 2: hard cut at 12.5 s; from there take B at in ~14.5 s, A stacked ~7.5 s.
// 4. Ctrl+Z undoes the switch in one step. Shots: Mirage + Light, 1366x768.
// Run: node planning/app/checks/r13-cm-wave2-takes.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 900)) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-cmw2t-'))
const wav = path.join(dir, 'song.wav')
// Irregular bursts (deterministic) so only one alignment fits.
const BURSTS = []
{
  let s = 12345
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  for (let t = 0.4; t < 29.5; t += 0.35 + r() * 0.9) BURSTS.push(Math.round(t * 100) / 100)
  const sr = 48000
  const frames = sr * 30
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const lv = BURSTS.some((b) => t >= b && t < b + 0.12) ? 0.95 : 0.2
    const v = Math.round(Math.sin(2 * Math.PI * 110 * t) * lv * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
const takeA = path.join(dir, 'Take A.mp4')
const takeB = path.join(dir, 'Take B.mp4')
const ff = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'ignore' })
ff(['-f', 'lavfi', '-i', 'color=c=0x884422:s=320x180:r=30:d=25', '-ss', '5', '-t', '25', '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', takeA])
ff(['-f', 'lavfi', '-i', 'color=c=0x224488:s=320x180:r=30:d=32', '-i', wav, '-filter_complex', '[1:a]adelay=2000|2000,apad,atrim=0:32[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-t', '32', takeB])

const app = await startFresh({ port: 9575, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
const clips = () => app.ev(`return window.__mmPreview.project.arrangement.scenes[0].panels[0].clips.map((c) => ({ src: c.sourceId, start: c.start, duration: c.duration, in: c.in ?? 0, alts: (c.alts ?? []).map((k) => ({ src: k.sourceId, in: k.in ?? 0, kind: k.kind })) }))`)
const setSelect = (testId, value) => app.ev(`const s = document.querySelector('[data-testid="${testId}"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, ${JSON.stringify(value)}); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return [...sel.options].map((o) => o.value + '=' + o.textContent)`)
const setTheme = (skin) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return r.dataset.theme`)
const note = () => app.ev(`return document.querySelector('[data-testid="mv-assist-note"]')?.textContent ?? null`)
const angles = () => app.ev(`return [...document.querySelectorAll('[data-testid="mv-angle"]')].map((b) => ({ text: b.textContent, disabled: b.disabled, cls: b.className, tip: b.title }))`)
const near = (a, b, tol = 0.07) => Math.abs(a - b) <= tol

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'CmTakes', resolution: '1280x720', fps: 30, sceneLength: 30, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  const p0 = project.arrangement.scenes[0].panels[0]
  p0.clips = [{ ...p0.clips[0], id: 'h1p0.f', sourceId: null, start: 0, duration: 30 }]
  const base = project.media[0]
  project.media = [
    ...project.media,
    { ...base, id: 'takeA', path: takeA, name: 'Take A.mp4', kind: 'video', naturalDuration: 25, width: 320, height: 180, hasAudio: true, durationOverride: null, panels: [] },
    { ...base, id: 'takeB', path: takeB, name: 'Take B.mp4', kind: 'video', naturalDuration: 32, width: 320, height: 180, hasAudio: true, durationOverride: null, panels: [] }
  ]
  for (const m of project.media.slice(-2)) { delete m.size; delete m.mtime; delete m.orientation; delete m.assetId }
  const sr = 48000
  project.music = {
    version: 1, sampleRate: sr, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: 0 }, markers: [],
    sources: [{ id: 'src1', ref: wav, name: 'song.wav', duration: 30, channels: 2, sampleRate: sr }],
    tracks: [{ id: 'trk1', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'mc1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 30 * sr, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
  }
  const file = path.join(dir, 'cmtakes.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)

  await studio('combined', '3')
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); return true`)
  await poll(`return document.querySelector('[data-testid="mv-takes-toggle"]') ? true : null`, 20000)
  await app.ev(`document.querySelector('[data-testid="mv-assist-cuts"]').click(); document.querySelector('[data-testid="mv-takes-toggle"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const tools = await poll(`return document.querySelector('[data-testid="mv-takes-tools"]') ? true : null`, 10000)
  const opts = await setSelect('mv-takes-add', 'takeA')
  await setSelect('mv-takes-add', 'takeB')
  const a0 = await angles()
  check('1a. Takes toolbar shows; both takes added, not synced yet', tools && a0.length === 2 && a0.every((b) => b.disabled), { opts, a0 })
  // The song peaks load in the background; Sync once they are there (the toolbar says so otherwise).
  await wait(3000)
  await app.ev(`document.querySelector('[data-testid="mv-takes-sync"]').click(); return true`)
  const synced = await poll(`const b = [...document.querySelectorAll('[data-testid="mv-angle"]')]; return b.length === 2 && b.every((x) => !x.disabled) ? true : null`, 60000)
  const a1 = await angles()
  check('1b. Sync lines both takes up with the song (angle buttons enabled, clear match)', synced && a1.every((b) => /is-sure/.test(b.cls)), { a1, note: await note() })

  await app.ev(`document.querySelector('[data-testid="mv-takes-build"]').click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  const built = await clips()
  const A = built.find((c) => c.src === 'takeA')
  check(
    '2. Build angles: filler 0-5 s, take A from 5 s at in 0, take B stacked at in ~7 s (kind take)',
    built.length === 2 && built[0].src === null && near(built[0].duration, 5, 0.1) && A && near(A.start, 5, 0.1) && near(A.in, 0, 0.1) && A.alts.length === 1 && A.alts[0].src === 'takeB' && near(A.alts[0].in, 7, 0.1) && A.alts[0].kind === 'take',
    { built, note: await note() }
  )
  await app.shot(path.join(shotsDir, `r13-cmwave2-takes-mirage-${size}.png`))

  await app.ev(`window.__mmPreview.seek(12.3); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelectorAll('[data-testid="mv-angle"]')[1].click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  const sw = await clips()
  const B = sw.find((c) => c.src === 'takeB')
  const n1 = await note()
  check(
    '3. Angle 2 at the playhead (12.3 s, On the beat): hard cut at 12.5 s, take B from there at in ~14.5 s, take A stacked at ~7.5 s',
    sw.length === 3 && B && near(B.start, 12.5) && near(B.in, 14.5, 0.1) && B.alts.length === 1 && B.alts[0].src === 'takeA' && near(B.alts[0].in, 7.5, 0.1) && /Angle 2 .* from 0:12/.test(n1 ?? ''),
    { sw, note: n1 }
  )
  await app.shot(path.join(shotsDir, `r13-cmwave2-takes-switched-mirage-${size}.png`))
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  const undone = await clips()
  check('4. Ctrl+Z undoes the switch in one step', undone.length === 2 && undone[1].src === 'takeA', undone)

  const theme = await setTheme('light')
  await wait(800)
  await app.shot(path.join(shotsDir, `r13-cmwave2-takes-light-${size}.png`))
  check('light theme shot taken', theme !== null, { theme })
  writeFileSync(path.join(shotsDir, 'r13-cm-wave2-takes.json'), JSON.stringify({ a1, built, sw }, null, 2))
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
