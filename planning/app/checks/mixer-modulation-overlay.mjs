// check: regression owner=R12b-EP2-modulation-finish retire-after=1.6.14
// Modulation overlay in the real app: a project with a pan lane on "Left" (one point, centre) and a square LFO (1 Hz,
// bipolar, depth 50 %) on Left · Pan opens in Arrange; the Left pan lane shows the dashed modulated curve over its own line
// and the "Modulated by Wobble" chip in its header; the "Right" pan lane (not modulated) shows neither. Shots in 7 themes.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-modulation-overlay.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mod-overlay-'))
const wav = path.join(scratch, 'tone.wav')
const projectFile = path.join(scratch, 'overlay.montage.json')
const SR = 48000
{
  const frames = SR * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.25 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9409 : 9410, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
async function saved() {
  const was = existsSync(projectFile) ? readFileSync(projectFile, 'utf8') : null
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  for (let i = 0; i < 60; i++) {
    await wait(300)
    if (!existsSync(projectFile)) continue
    const now = readFileSync(projectFile, 'utf8')
    if (now !== was) { try { return JSON.parse(now) } catch { /* still being written */ } }
  }
  return was ? JSON.parse(was) : null
}

try {
  await poll(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('error ' + e.message + ' ' + String(e.error?.stack ?? '').slice(0, 1500))); const ce = console.error; console.error = (...a) => { window.__errs.push(a.map((x) => String(x?.stack ?? x)).join(' ').slice(0, 800)); ce(...a) }; return true`, 30000)
  out.hub = await poll(`const b = document.querySelector('[data-hub="new-music"]'); if (!b) return null; b.click(); return true`, 30000)
  out.create = await poll(`const b = document.querySelector('[data-testid="nm-create"]'); if (!b) return null; b.click(); return true`, 15000)
  out.add = await poll(`const b = document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]'); if (!b) return null; b.click(); return true`, 15000)
  if (!out.add) {
    await app.shot(path.join(shotsDir, `mixer-modulation-overlay-setup-${size}.png`))
    out.testids = await app.ev(`return [...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid).filter((x) => /music|nm-|add/.test(x)).slice(0, 60)`)
    out.page = await app.ev(`return { root: document.getElementById('root')?.innerHTML.length ?? -1, text: document.body.innerText.slice(0, 400), html: document.body.innerHTML.slice(0, 600), errs: window.__errs }`).catch((e) => String(e))
  }
  await wait(4000)
  let project = await saved()
  for (let i = 0; i < 3 && !project?.music?.tracks?.some((t) => (t.clips ?? []).length > 0); i++) { await wait(2000); project = await saved() }
  out.steps = { hub: out.hub, create: out.create, add: out.add, saved: !!project }
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported and the project saved', !!src)
  project.music.tracks = [
    { ...src, id: 'vl', name: 'Left', pan: 0, gainDb: 0 },
    { ...src, id: 'vr', name: 'Right', pan: 0, gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-r` })) }
  ]
  project.music.automation = [
    { id: 'panL', prop: 'pan', target: 'vl', anchor: 'absolute', points: [{ pos: 0, v: 0, e: { k: 'linear' } }] },
    { id: 'panR', prop: 'pan', target: 'vr', anchor: 'absolute', points: [{ pos: 0, v: 0, e: { k: 'linear' } }] }
  ]
  project.music.modulators = [
    { id: 'wob', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'square', rateHz: 1, targets: [{ track: 'vl', prop: 'pan', depth: 0.5 }] }
  ]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  // the lane rows carry no track id: find the Left / Right pan lanes by their order (Left is the first track)
  const info = await poll(`const ls = [...document.querySelectorAll('[data-testid="arr-automation-lane"][data-prop="pan"]')]; if (ls.length < 2) return null; return ls.map((l) => ({ modulated: l.dataset.modulated === 'true', chip: l.querySelector('[data-testid="mod-overlay-chip"]')?.textContent ?? null, overlayPts: (l.querySelector('[data-testid="mod-overlay-line"]')?.getAttribute('points') ?? '').split(' ').filter(Boolean).length, line: !!l.querySelector('[data-testid="arr-automation-line"]') }))`, 15000)
  out.lanes = info
  check('two pan lanes in the arrangement', Array.isArray(info) && info.length === 2, info)
  check('Left pan lane: modulated, chip "Modulated by Wobble", overlay drawn over its line', info?.[0]?.modulated && info[0].chip === 'Modulated by Wobble' && info[0].overlayPts > 50 && info[0].line, info?.[0])
  check('Right pan lane: no chip, no overlay', info?.[1] && !info[1].modulated && info[1].chip === null && info[1].overlayPts === 0, info?.[1])
  // the overlay alternates between hard right and hard left (two distinct y values over the first second)
  out.ys = await app.ev(`const l = document.querySelector('[data-testid="mod-overlay-line"]'); const ys = new Set(l.getAttribute('points').split(' ').slice(0, 40).map((p) => p.split(',')[1])); return [...ys]`)
  check('overlay: square wave between two levels', Array.isArray(out.ys) && out.ys.length >= 2, out.ys)
  out.chipFits = await app.ev(`const c = document.querySelector('[data-testid="mod-overlay-chip"]'); const h = c.closest('.arr-auto-head').getBoundingClientRect(); const r = c.getBoundingClientRect(); return { inside: r.left >= h.left - 0.5 && r.right <= h.right + 0.5 && r.top >= h.top - 0.5 && r.bottom <= h.bottom + 0.5, w: Math.round(r.width), h: Math.round(r.height) }`)
  check('chip stays inside the lane header', out.chipFits?.inside, out.chipFits)
  await app.ev(`document.querySelector('[data-testid="mod-overlay-line"]')?.closest('[data-testid="arr-automation-lane"]')?.scrollIntoView({ block: 'center' }); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `mixer-modulation-overlay-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `mixer-modulation-overlay-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED')
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
