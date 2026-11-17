// check: regression owner=R12b-G4-VCA-macros-finish retire-after=1.6.14
// VCA level lane + macro ranges in the real app. A project with Left/Right (Left in "VCA 1") and a macro on Right's fader.
// 1) VCA menu "Automate VCA level" adds the VCA lane to the arrangement (one point at 0 dB), a double-click on the lane adds a
//    lower point: the export has Left following the lane (mid-way between, then the point's level) and Right unchanged.
// 2) Macro settings: "At 0% (dB)" for Right typed as -12 (Enter): saved range -12..0 in one step; the macro slider to 0%
//    puts Right's fader at -12 dB and the export has Right 12 dB lower.
// 3) Shots in 7 themes: the member chip "VCA … dB", the one-line VCA dB, the ⋯ edge (HC), the macro panel and the lane.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-vca-finish.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mixer-vca-finish-'))
const wav = path.join(scratch, 'left-right.wav')
const projectFile = path.join(scratch, 'vca-finish.montage.json')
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

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9407 : 9408, env })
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
const PANEL = '[data-testid="mixer-vca-menu-panel"]'
const MPANEL = '[data-testid="mixer-macro-menu-panel"]'
const LANE = '[data-testid="arr-vca-automation-lane"]'
const trk = (p, id) => p?.music?.tracks.find((t) => t.id === id)
const openMenu = (host, testId) => `const d = document.querySelector('${host} [data-testid="${testId}"]'); if (!d) return false;
  const ready = () => { const p = document.querySelector('[data-testid="${testId}-panel"]'); return d.open && p && getComputedStyle(p).visibility === 'visible' && p.getBoundingClientRect().height > 0 };
  for (let n = 0; n < 3 && !ready(); n++) { if (!d.open) d.querySelector('summary')?.click(); for (let i = 0; i < 20 && !ready(); i++) await new Promise((r) => setTimeout(r, 100)) }
  await new Promise((r) => setTimeout(r, 300)); return ready()`
const closeMenu = (host, testId) => `const d = document.querySelector('${host} [data-testid="${testId}"]'); if (d?.open) d.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`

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
  project.music.vcas = [{ id: 'vca1', name: 'VCA 1', gainDb: -3, mute: false, solo: false, members: ['vl'] }]
  project.music.macros = [{ id: 'm1', name: 'Fade', value: 1, targets: [{ kind: 'gainDb', id: 'vr', min: -24, max: 0 }] }]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await nullClock()
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  check('VCA strip and macro strip in the docked mixer', await poll(`return !!document.querySelector('${VCA}') && !!document.querySelector('[data-testid="mixer-macro"]')`, 10000))
  const base = await exportMix(path.join(scratch, 'base.wav'))
  const bf = path.join(scratch, 'base.wav')
  out.base = base.ok ? { left: rmsDb(bf, 0, 3.1, 3.8), right: rmsDb(bf, 1, 3.1, 3.8), leftMid: rmsDb(bf, 0, 0.98, 1.02) } : base
  check('baseline export (VCA at -3 dB)', base.ok, out.base)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  // Member chip + one-line VCA dB readout.
  out.chip = await app.ev(`const c = document.querySelector('[data-testid="mixer-strip"][data-track-id="vl"] [data-testid="mixer-vca-chip"]'); const r2 = document.querySelector('[data-testid="mixer-strip"][data-track-id="vr"] [data-testid="mixer-vca-chip"]');
    const d = document.querySelector('${VCA} [data-testid="mixer-vca-db"]'); const lh = parseFloat(getComputedStyle(d).lineHeight) || 16;
    return { text: c?.textContent, db: c?.dataset.db, onRight: !!r2, dbText: d?.textContent, dbLines: Math.round(d.getBoundingClientRect().height / lh), dbClipped: d.scrollWidth > d.clientWidth + 1 }`)
  check('member chip "VCA −3 dB" on Left only', out.chip?.text?.trim() === 'VCA −3 dB' && !out.chip.onRight, out.chip)
  check('VCA dB readout on one line, not clipped', out.chip?.dbLines === 1 && !out.chip.dbClipped, out.chip)

  // 1) Automate VCA level from the VCA menu.
  check('VCA menu opens', await app.ev(openMenu(VCA, 'mixer-vca-menu')))
  out.automate = await app.ev(`const b = document.querySelector('${PANEL} [data-testid="mixer-vca-automate"]'); if (!b) return null; const t0 = b.textContent; b.click(); await new Promise((r) => setTimeout(r, 700)); const b2 = document.querySelector('${PANEL} [data-testid="mixer-vca-automate"]'); return { before: t0, after: b2?.textContent, disabled: b2?.disabled }`)
  await app.ev(closeMenu(VCA, 'mixer-vca-menu'))
  check('"Automate VCA level" then shows "Level lane shown" (disabled)', out.automate?.before === 'Automate VCA level' && out.automate?.after === 'Level lane shown' && out.automate?.disabled, out.automate)
  check('the VCA lane row appears in the arrangement', await poll(`return !!document.querySelector('${LANE}')`, 5000))
  // Double-click the lane at 2 s (middle of the 4 s clip), three quarters down: a lower point.
  out.dbl = await app.ev(`const lane = document.querySelector('${LANE} [data-testid="arr-automation-curve"]'); const clip = document.querySelector('[data-testid="music-lane"] .arr-clip, .arr-clip');
    if (!lane || !clip) return { lane: !!lane, clip: !!clip };
    lane.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300));
    const cr = clip.getBoundingClientRect(); const lr = lane.getBoundingClientRect();
    const x = cr.left + cr.width / 2, y = lr.top + lr.height * 0.75;
    // dispatched on the lane's own drawing (inside the curve lane): a hit-test could land on the sticky header when scrolled
    const el = lane.querySelector('svg.arr-auto-svg'); if (!el) return { el: false };
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 2 }));
    await new Promise((r) => setTimeout(r, 700)); return { x: Math.round(x - lr.left), clipW: Math.round(cr.width), el: el.className?.baseVal ?? el.className }`)
  let p = await saved()
  const lane = (p?.music?.automation ?? []).find((c) => c.target === 'vca1' && c.prop === 'volume')
  out.lane = lane
  const low = lane?.points?.[1]?.v
  check('VCA lane saved with the 0 dB start point and a lower point', lane?.points?.length === 2 && lane.points[0].v === 0 && typeof low === 'number' && low < -3, { dbl: out.dbl, lane })
  check('member faders unchanged by the lane', trk(p, 'vl')?.gainDb === 0 && trk(p, 'vr')?.gainDb === 0)
  // Lane shots: the finished-export Activity card (it has no close control) is hidden for the shot only, and the arrangement
  // is scrolled to the start so the clips and both lane points are in view.
  await app.ev(`const a = document.querySelector('[data-testid="music-activity"]'); if (a) a.style.display = 'none';
    for (let e = document.querySelector('${LANE}'); e; e = e.parentElement) if (e.scrollLeft) e.scrollLeft = 0;
    await new Promise((r) => setTimeout(r, 400)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `mixer-vca-lane-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  const ex1 = await exportMix(path.join(scratch, 'lane.wav'))
  const lf = path.join(scratch, 'lane.wav')
  out.laneMix = ex1.ok ? { left: rmsDb(lf, 0, 3.1, 3.8), right: rmsDb(lf, 1, 3.1, 3.8), leftMid: rmsDb(lf, 0, 0.98, 1.02) } : ex1
  const after = out.laneMix?.left - out.base?.left, mid = out.laneMix?.leftMid - out.base?.leftMid, dr = out.laneMix?.right - out.base?.right
  // after the last point the lane holds `low`; at 1 s (about half-way, depending where the click landed) it is between 0 and low
  check('export: Left follows the VCA lane (holds the low point after it, between on the ramp), Right unchanged', ex1.ok && Math.abs(after - low) < 0.15 && mid < -0.5 && mid > low + 0.5 && Math.abs(dr) < 0.05, { after, mid, low, dr })

  // 2) Macro range: Right at 0% = -12 dB, then the macro to 0%.
  check('macro settings open', await app.ev(openMenu('[data-testid="mixer-macro"]', 'mixer-macro-menu')))
  out.rangeUi = await app.ev(`const i = document.querySelector('${MPANEL} [data-testid="mixer-macro-min"]'); if (!i) return null; i.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '-12'); i.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 700));
    const k = document.querySelector('${MPANEL} [data-testid="mixer-macro-kind"]'); return { min: document.querySelector('${MPANEL} [data-testid="mixer-macro-min"]')?.value, max: document.querySelector('${MPANEL} [data-testid="mixer-macro-max"]')?.value, kind: k?.value }`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(openMenu('[data-testid="mixer-macro"]', 'mixer-macro-menu'))
    const f = path.join(shotsDir, `mixer-vca-macro-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(closeMenu('[data-testid="mixer-macro"]', 'mixer-macro-menu'))
  p = await saved()
  const tgt = p?.music?.macros?.[0]?.targets?.[0]
  check('range saved as -12..0 dB (Level)', tgt?.min === -12 && tgt?.max === 0 && tgt?.kind === 'gainDb' && trk(p, 'vr')?.gainDb === 0, { ui: out.rangeUi, tgt })
  await app.ev(`const s = document.querySelector('[data-testid="mixer-macro"] input[type="range"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, '0'); s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  p = await saved()
  check('macro at 0% puts Right at the new range start (-12 dB)', trk(p, 'vr')?.gainDb === -12 && p?.music?.macros?.[0]?.value === 0, { vr: trk(p, 'vr')?.gainDb, value: p?.music?.macros?.[0]?.value })
  const ex2 = await exportMix(path.join(scratch, 'macro.wav'))
  const mf = path.join(scratch, 'macro.wav')
  out.macroMix = ex2.ok ? { right: rmsDb(mf, 1, 3.1, 3.8) } : ex2
  const dm = out.macroMix?.right - out.base?.right
  check('export: Right 12 dB lower', ex2.ok && Math.abs(dm + 12) < 0.1, { dm })

  // 3) Strip shots (chip, one-line dB, ⋯ edge in HC) on the Mix page in every theme, plus the HC border probe.
  await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); const a = document.querySelector('[data-testid="music-activity"]'); if (a) a.style.display = 'none'; return true`)
  out.chipInView = await app.ev(`const c = document.querySelector('[data-testid="mixer-strip"][data-track-id="vl"] [data-testid="mixer-vca-chip"]'); const b = document.querySelector('[data-testid="mixer"] .mx-board'); if (!c || !b) return null; const r = c.getBoundingClientRect(), br = b.getBoundingClientRect(); return r.height > 0 && r.top >= br.top - 0.5 && r.bottom <= br.bottom + 0.5`)
  check('member chip inside the visible mixer board', out.chipInView, out.chipInView)
  out.hcEdge = null
  for (const t of THEMES) {
    await app.ev(look(t))
    if (t.contrast) out.hcEdge = await app.ev(`const s = document.querySelector('${VCA} [data-testid="mixer-vca-menu"] > summary'); const cs = getComputedStyle(s); return cs.borderTopStyle + ' ' + cs.borderTopWidth`)
    await app.ev(`document.querySelector('${VCA}')?.scrollIntoView({ block: 'nearest', inline: 'center' }); return true`)
    const f = path.join(shotsDir, `mixer-vca-chip-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('HC: the ⋯ settings button has a visible edge', /^solid [1-9]/.test(out.hcEdge ?? ''), out.hcEdge)
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `mixer-vca-finish-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED', JSON.stringify({ base: out.base, lane: out.laneMix, macro: out.macroMix }))
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
