// check: regression owner=R12b-G4-VCA-macros retire-after=1.6.14
// VCA groups in the real app: Add VCA in the mixer, put "Left" in it from the VCA menu, pull the VCA fader down: the saved
// faders do not move, the exported mix has Left lowered by the VCA level (dB printed) and Right unchanged (no summing);
// one Ctrl Z takes the whole drag back. Spill shows only Left (banner, Esc shows all). Fold to faders writes the level
// into Left's fader and sets the VCA to 0 dB: the next export is the same level. Shots of the VCA strip + menu in 7 themes.
// Material: one stereo WAV (left 300 Hz, right 1 kHz, both -12 dBFS) on two tracks: Left panned hard left, Right hard right.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-vca.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mixer-vca-'))
const wav = path.join(scratch, 'left-right.wav')
const projectFile = path.join(scratch, 'vca.montage.json')
const mixFile = path.join(scratch, 'Mix vca.wav')
const SR = 48000
{
  const frames = SR * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 300 * i) / SR) * 0.25 * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 1000 * i) / SR) * 0.25 * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

/** RMS in dBFS of one channel (0 left, 1 right) of a PCM 16/24-bit or float WAV between two times (s). */
function rmsDb(file, ch, from, to) {
  const b = readFileSync(file)
  let p = 12, fmt = null, data = null
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), len = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(p + 8), channels: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') data = { at: p + 8, len }
    p += 8 + len + (len & 1)
  }
  if (!fmt || !data) return null
  const bps = fmt.bits / 8, frame = bps * fmt.channels
  const read = (o) => (fmt.format === 3 ? b.readFloatLE(o) : fmt.bits === 24 ? b.readIntLE(o, 3) / 8388608 : b.readInt16LE(o) / 32768)
  let s = 0, n = 0
  for (let i = Math.floor(from * fmt.rate); i < Math.floor(to * fmt.rate) && (i + 1) * frame <= data.len; i++, n++) { const v = read(data.at + i * frame + ch * bps); s += v * v }
  return n ? 10 * Math.log10(s / n + 1e-30) : null
}
const levels = (f) => ({ left: rmsDb(f, 0, 1, 3), right: rmsDb(f, 1, 1, 3) })

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9405 : 9406, env })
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
const setSelect = (sel, v) => app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const FINAL = new Set(['done', 'completed', 'succeeded', 'failed', 'cancelled'])
const renderJobs = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
const nullClock = () => app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
async function exportMix(copyTo) {
  await nullClock()
  await wait(800)
  const before = (await renderJobs()).length
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  if (!(await poll(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`, 5000))) return { error: 'mix dialog did not open' }
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  await setSelect('[data-testid="render-stems"]', 'mix')
  await setSelect('[data-testid="render-bits"]', 'wav24')
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  for (let i = 0; i < 90; i++) {
    const s = await renderJobs()
    if (s.length > before && s.slice(before).every((x) => FINAL.has(x.split(':')[0]))) {
      const ok = s.slice(before).every((x) => x === 'done') && existsSync(mixFile)
      if (ok) copyFileSync(mixFile, copyTo)
      return { jobs: s.slice(before), ok }
    }
    await wait(500)
  }
  return { error: 'render did not finish' }
}
const VCA = '[data-testid="mixer-vca"]'
const vcaOf = (p) => p?.music?.vcas?.[0] ?? null
const trk = (p, id) => p?.music?.tracks.find((t) => t.id === id)
const visibleStrips = `return [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((e) => e.dataset.trackId)`
// The open menu panel is portaled (DetailsMenu): its controls live under [data-testid="mixer-vca-menu-panel"].
const PANEL = '[data-testid="mixer-vca-menu-panel"]'
const openMenu = `const d = document.querySelector('${VCA} [data-testid="mixer-vca-menu"]'); if (!d) return false; if (!d.open) d.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 600)); return !!document.querySelector('${PANEL}')`
const closeMenu = `const d = document.querySelector('${VCA} [data-testid="mixer-vca-menu"]'); if (d?.open) d.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`
async function faderDown(n) {
  for (let i = 0; i < n; i++) {
    await app.ev(`const s = document.querySelector('${VCA} .mu-fader-row [role="slider"]'); s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return true`)
  }
  await wait(600)
}

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the stereo WAV is imported and the project saved', !!src)
  project.music.tracks = [
    { ...src, id: 'vl', name: 'Left', pan: -1, gainDb: 0 },
    { ...src, id: 'vr', name: 'Right', pan: 1, gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-r` })) }
  ]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await nullClock()
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="vl"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('both strips in the mixer', await poll(`return document.querySelectorAll('[data-testid="mixer-strip"]').length === 2`, 10000))
  const base = await exportMix(path.join(scratch, 'base.wav'))
  out.base = base.ok ? levels(path.join(scratch, 'base.wav')) : base
  check('baseline export', base.ok, out.base)

  // Add VCA (no selection: no members), then Left from its menu.
  await app.ev(`document.querySelector('[data-testid="mixer-add-vca"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  const added = await poll(`return !!document.querySelector('${VCA}')`, 5000)
  if (!added) {
    const p0 = await saved()
    out.addDiag = await app.ev(`const m = document.querySelector('[data-testid="mixer"]'); return { docked: m?.dataset.docked, mixers: document.querySelectorAll('[data-testid="mixer"]').length, addBtn: !!document.querySelector('[data-testid="mixer-add-vca"]'), vcas: ${JSON.stringify(p0?.music?.vcas ?? null)} }`)
  }
  check('Add VCA puts a VCA strip in the mixer', added, out.addDiag)
  check('VCA menu opens', await app.ev(openMenu))
  out.memberPick = await app.ev(`const i = [...document.querySelectorAll('${PANEL} [data-testid="mixer-vca-member"]')].find((e) => (e.parentElement?.textContent || '').includes('Left')); if (!i) return null; i.click(); await new Promise((r) => setTimeout(r, 700)); return i.checked`)
  let p = await saved()
  check('Left is a member; the VCA is saved at 0 dB', JSON.stringify(vcaOf(p)?.members) === '["vl"]' && vcaOf(p)?.gainDb === 0, vcaOf(p))
  // Close the Activity panel the export opened (it squeezes the docked mixer), then shoot the open menu in every theme.
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    out.menuOpen = await app.ev(openMenu)
    const f = path.join(shotsDir, `mixer-vca-menu-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('menu panel open for the shots', out.menuOpen)
  await app.ev(closeMenu)

  // Pull the VCA fader down; the members' own faders stay; one Ctrl Z takes the whole drag back.
  await faderDown(3)
  p = await saved()
  const vdb = vcaOf(p)?.gainDb
  out.vcaDb = vdb
  check('VCA level below 0 dB, Left and Right faders unchanged', typeof vdb === 'number' && vdb < -1 && trk(p, 'vl')?.gainDb === 0 && trk(p, 'vr')?.gainDb === 0, { vdb, l: trk(p, 'vl')?.gainDb })
  const moved = await exportMix(path.join(scratch, 'vca.wav'))
  out.vca = moved.ok ? levels(path.join(scratch, 'vca.wav')) : moved
  const dl = out.vca?.left - out.base?.left, dr = out.vca?.right - out.base?.right
  check('export: Left lowered by the VCA level, Right unchanged (no summing)', moved.ok && Math.abs(dl - vdb) < 0.1 && Math.abs(dr) < 0.05, { dl, dr, vdb })
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `mixer-vca-strip-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  p = await saved()
  check('one Ctrl Z takes the whole fader move back', vcaOf(p)?.gainDb === 0 && JSON.stringify(vcaOf(p)?.members) === '["vl"]', vcaOf(p))

  // Spill: only Left is shown; Esc shows both again.
  await app.ev(`document.querySelector('${VCA} [data-testid="mixer-vca-spill"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.spill = await app.ev(visibleStrips)
  const banner = await app.ev(`return !!document.querySelector('[data-testid="mixer-spill-banner"]')`)
  check('Spill shows only the VCA members (banner shown)', JSON.stringify(out.spill) === '["vl"]' && banner, out.spill)
  { const f = path.join(shotsDir, `mixer-vca-spill-mirage-${size}.png`); await app.shot(f); out.shots.push(f) }
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.unspill = await app.ev(visibleStrips)
  check('Esc shows every strip again', (out.unspill ?? []).length === 2, out.unspill)

  // Fold to faders: same mix, level now on Left's fader, VCA back at 0 dB.
  await faderDown(3)
  p = await saved()
  const v2 = vcaOf(p)?.gainDb
  await app.ev(openMenu)
  await app.ev(`document.querySelector('${PANEL} [data-testid="mixer-vca-fold"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  p = await saved()
  check('Fold to faders: Left fader = VCA level, VCA at 0 dB', vcaOf(p)?.gainDb === 0 && Math.abs((trk(p, 'vl')?.gainDb ?? 99) - v2) < 1e-9, { v2, left: trk(p, 'vl')?.gainDb })
  await app.ev(closeMenu)
  const folded = await exportMix(path.join(scratch, 'fold.wav'))
  out.fold = folded.ok ? levels(path.join(scratch, 'fold.wav')) : folded
  check('export after fold: Left lowered by the same amount', folded.ok && Math.abs(out.fold.left - out.base.left - v2) < 0.1 && Math.abs(out.fold.right - out.base.right) < 0.05, { dl: out.fold?.left - out.base?.left, v2 })
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `mixer-vca-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED', JSON.stringify({ base: out.base, vca: out.vca, fold: out.fold, vcaDb: out.vcaDb }))
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
