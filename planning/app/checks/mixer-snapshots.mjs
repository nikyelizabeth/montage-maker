// check: regression owner=R12b-snapshots retire-after=1.6.14
// Mixer snapshots in the real app: Snapshots menu → Save mix "Rough"; pull Left's fader down; Compare lists "Left · Fader";
// Recall brings the fader back and the exported mix matches the baseline (dB printed); one Ctrl Z takes the recall back.
// Mix A/B: B keeps the mix, a fader move on B, A brings the A mix back, B the B mix. Save as template + Apply (same names).
// Shots of the open menu with the Compare table in 7 themes (panel opaque and inside the window).
// Material: one stereo WAV (left 300 Hz, right 1 kHz, -12 dBFS) on two tracks, Left panned hard left, Right hard right.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-snapshots.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mixer-snap-'))
const wav = path.join(scratch, 'left-right.wav')
const projectFile = path.join(scratch, 'snap.montage.json')
const mixFile = path.join(scratch, 'Mix snap.wav')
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
const app = await startFresh({ port: size === '1366x768' ? 9407 : 9408, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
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
const trk = (p, id) => p?.music?.tracks.find((t) => t.id === id)
const MENU = '[data-testid="mixer-snapshots"]'
const PANEL = '[data-testid="mixer-snapshots-panel"]'
const openMenu = `const d = document.querySelector('${MENU}'); if (!d) return false;
  const ready = () => { const p = document.querySelector('${PANEL}'); return d.open && p && getComputedStyle(p).visibility === 'visible' && p.getBoundingClientRect().height > 0 };
  for (let n = 0; n < 3 && !ready(); n++) { if (!d.open) d.querySelector('summary')?.click(); for (let i = 0; i < 20 && !ready(); i++) await new Promise((r) => setTimeout(r, 100)) }
  await new Promise((r) => setTimeout(r, 300)); return ready()`
const closeMenu = `const d = document.querySelector('${MENU}'); if (d?.open) d.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`
const click = (testid, nth = 0) => app.ev(`const b = document.querySelectorAll('${PANEL} [data-testid="${testid}"]')[${nth}]; if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
const msg = () => app.ev(`return document.querySelector('${PANEL} [data-testid="mixsnap-msg"]')?.textContent ?? null`)
const panelInfo = `const t = document.querySelector('${PANEL} .mixsnap'); if (!t) return null; const cs = getComputedStyle(t); const r = t.getBoundingClientRect(); const bg = cs.backgroundColor;
  return { bg, opaque: bg !== 'transparent' && !/rgba\\([^)]*,\\s*0\\)$/.test(bg), inWindow: r.left >= 0 && r.top >= 0 && r.right <= document.documentElement.clientWidth && r.bottom <= document.documentElement.clientHeight, width: Math.round(r.width) }`
async function faderDown(id, n) {
  for (let i = 0; i < n; i++) {
    // the strip commits a fader gesture on key-up (one undo step per gesture)
    await app.ev(`const s = document.querySelector('[data-testid="mixer-strip"][data-track-id="${id}"] [role="slider"][aria-orientation="vertical"]'); if (!s) return false; s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 100)); s.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return true`)
  }
  await wait(600)
}
const undo = () => app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)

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
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  // Save mix "Rough".
  check('Snapshots menu opens', await app.ev(openMenu))
  await app.ev(`const i = document.querySelector('${PANEL} [data-testid="mixsnap-name"] input, ${PANEL} input[data-testid="mixsnap-name"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Rough'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)
  check('Save mix pressed', await click('mixsnap-save'))
  await app.ev(closeMenu)
  let p = await saved()
  check('snapshot "Rough" saved in the project', p?.music?.mixSnapshots?.list?.[0]?.name === 'Rough', p?.music?.mixSnapshots?.list?.map((x) => x.name))

  // Move Left down; Compare lists the fader.
  await faderDown('vl', 3)
  p = await saved()
  const moved = trk(p, 'vl')?.gainDb
  out.movedDb = moved
  check('Left fader moved down', typeof moved === 'number' && moved < -1, moved)
  await app.ev(openMenu)
  await click('mixsnap-compare')
  out.diff = await app.ev(`return [...document.querySelectorAll('${PANEL} [data-testid="mixsnap-diff"] tbody tr')].map((r) => [...r.children].map((c) => c.textContent).join(' | '))`)
  check('Compare lists Left · Fader and nothing else', out.diff?.length === 1 && /^Left \| Fader \| .* dB \| 0\.0 dB$/.test(out.diff[0]), out.diff)
  out.panelByTheme = {}
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(openMenu)
    out.panelByTheme[t.id] = await app.ev(panelInfo)
    const f = path.join(shotsDir, `mixer-snapshots-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('menu panel opaque and inside the window (every theme)', Object.values(out.panelByTheme).every((x) => x?.opaque && x.inWindow), out.panelByTheme)

  // Recall: fader back, export matches the baseline; one Ctrl Z takes the recall back.
  await app.ev(openMenu)
  check('Recall pressed', await click('mixsnap-recall'))
  out.recallMsg = await msg()
  await app.ev(closeMenu)
  p = await saved()
  check('Recall brings Left back to 0 dB', trk(p, 'vl')?.gainDb === 0, { gain: trk(p, 'vl')?.gainDb, msg: out.recallMsg })
  const rec = await exportMix(path.join(scratch, 'recalled.wav'))
  out.recalled = rec.ok ? levels(path.join(scratch, 'recalled.wav')) : rec
  check('export after recall matches the baseline (within 0.05 dB)', rec.ok && Math.abs(out.recalled.left - out.base.left) < 0.05 && Math.abs(out.recalled.right - out.base.right) < 0.05, { base: out.base, recalled: out.recalled })
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await undo()
  p = await saved()
  check('one Ctrl Z takes the recall back', trk(p, 'vl')?.gainDb === moved, trk(p, 'vl')?.gainDb)

  // Mix A/B: B keeps the mix; move Right on B; A brings the A mix back; B the B mix.
  await app.ev(openMenu)
  check('switch to B', await click('mixsnap-ab-b'))
  await app.ev(closeMenu)
  await faderDown('vr', 2)
  p = await saved()
  const rB = trk(p, 'vr')?.gainDb
  await app.ev(openMenu)
  check('switch to A', await click('mixsnap-ab-a'))
  await app.ev(closeMenu)
  p = await saved()
  check('A: Right back to 0 dB, Left still at the moved level', trk(p, 'vr')?.gainDb === 0 && trk(p, 'vl')?.gainDb === moved && p?.music?.mixSnapshots?.ab?.active === 'a', { r: trk(p, 'vr')?.gainDb, l: trk(p, 'vl')?.gainDb })
  await app.ev(openMenu)
  await click('mixsnap-ab-b')
  await app.ev(closeMenu)
  p = await saved()
  check('B: Right at its B level again', typeof rB === 'number' && rB < 0 && trk(p, 'vr')?.gainDb === rB, { rB, r: trk(p, 'vr')?.gainDb })

  // Template: save (unprotected project, unencrypted profile) and apply to the same strips.
  await app.ev(openMenu)
  await click('mixsnap-save-template')
  await wait(800)
  out.templateMsg = await msg()
  out.templates = await app.ev(`return document.querySelectorAll('${PANEL} [data-testid="mixsnap-template"]').length`)
  await app.ev(closeMenu)
  await app.ev(openMenu)
  out.templates = await app.ev(`return document.querySelectorAll('${PANEL} [data-testid="mixsnap-template"]').length`)
  check('Save as template lists one template', out.templates === 1, { n: out.templates, msg: out.templateMsg })
  await faderDown('vr', 2)
  await app.ev(openMenu)
  check('Apply template pressed', await click('mixsnap-template-apply'))
  await app.ev(closeMenu)
  p = await saved()
  check('template brings Right back to its saved level', trk(p, 'vr')?.gainDb === rB, trk(p, 'vr')?.gainDb)
} catch (err) {
  check('no exception', false, String(err?.stack ?? err))
} finally {
  out.results = results
  out.passAll = results.length > 0 && results.every((r) => r.pass)
  writeFileSync(path.join(shotsDir, `mixer-snapshots-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED', size, JSON.stringify({ base: out.base, recalled: out.recalled, movedDb: out.movedDb }))
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
