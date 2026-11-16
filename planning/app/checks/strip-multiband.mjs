// check: regression owner=R12b-multiband retire-after=1.6.14
// Multiband compressor in the real app: a track with a Multiband compressor (3 bands, only the low band compressing: -40 dB,
// 4:1) exports a mix whose loud 60 Hz part is turned down while a 5 kHz tone keeps its level; "Effects on Bass" shows the band
// drawing (2 crossovers) and the controls of 3 bands; picking 5 bands is one undo step (Ctrl Z gives 3 back); the GR meter is
// live while it plays. Shots of the editor in all 7 themes.
// Material: one stereo WAV (60 Hz at -6 dBFS + 5 kHz at -20 dBFS, 6 s), imported once; the saved project gets the insert and
// is reopened. Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/strip-multiband.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, fullParams, mbBandParam } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-multiband-'))
const wav = path.join(scratch, 'bass-and-hat.wav')
const projectFile = path.join(scratch, 'multiband.montage.json')
const mixFile = path.join(scratch, 'Mix multiband.wav')
const SR = 48000
const SECONDS = 6
{
  const frames = SR * SECONDS
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.sin((2 * Math.PI * 60 * i) / SR) * 0.5 + Math.sin((2 * Math.PI * 5000 * i) / SR) * 0.1
    const s = Math.round(v * 32767)
    buf.writeInt16LE(s, 44 + i * 4); buf.writeInt16LE(s, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

/** Left-channel level of the f Hz component in dBFS between two times (s): single-bin DFT of a PCM 16/24-bit or float WAV. */
function toneDb(file, f, from, to) {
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
  let re = 0, im = 0, n = 0
  for (let i = Math.floor(from * fmt.rate); i < Math.floor(to * fmt.rate) && (i + 1) * frame <= data.len; i++, n++) {
    const v = read(data.at + i * frame), w = (2 * Math.PI * f * i) / fmt.rate
    re += v * Math.cos(w); im += v * Math.sin(w)
  }
  return n ? 20 * Math.log10((2 * Math.hypot(re, im)) / n + 1e-30) : null
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9401 : 9402, env })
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
const mbOf = (p) => p?.music?.tracks.find((t) => t.id === 'mb-bass')?.inserts?.[0]
const setSelect = (sel, v) => app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const FINAL = new Set(['done', 'completed', 'succeeded', 'failed', 'cancelled'])
const renderJobs = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
const nullClock = () => app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
async function exportMix(copyTo) {
  out.nullBeforeExport = await nullClock()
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
const editorState = `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="multiband"]'); if (!ed) return null;
  const r = ed.getBoundingClientRect(); const d = ed.closest('.ui-dialog')?.getBoundingClientRect();
  const svg = document.querySelector('[data-testid="fx-mb-bands"]');
  return { keys: [...ed.querySelectorAll('[data-testid="fx-param"]')].map((p) => p.dataset.key), bands: svg?.getAttribute('data-bands') ?? null,
    crossovers: document.querySelectorAll('[data-testid="fx-mb-crossover"]').length, label: svg?.getAttribute('aria-label') ?? null,
    drawW: svg ? +svg.getBoundingClientRect().width.toFixed(1) : null,
    ticks: [...document.querySelectorAll('[data-testid="fx-mb-tick"]')].map((t) => t.textContent),
    xlabels: [...document.querySelectorAll('[data-testid="fx-mb-crossover-label"]')].map((t) => t.textContent),
    rows: [...ed.querySelectorAll('.fx-mb-row')].map((g) => ({ row: g.dataset.row, head: g.querySelector('.fx-mb-head')?.textContent ?? '', keys: [...g.querySelectorAll('[data-testid="fx-param"]')].map((p) => p.dataset.key) })),
    inside: !!(d && r.left >= d.left - 1 && r.right <= d.right + 1) }`
/** Real key presses in the app window through DevTools (Input.dispatchKeyEvent), so Tab moves focus and :focus-visible applies. */
async function keys(port) {
  const ts = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk })
    await wait(150)
  }
  return { press, close: () => ws.close() }
}
// Where focus is in the multiband editor and whether its ring shows (outline or box-shadow on the element or its knob face)
const focusState = `const a = document.activeElement; const p = a?.closest('[data-testid="fx-param"], [data-testid="fx-mix"]'); const row = a?.closest('.fx-mb-row');
  const cs = a ? getComputedStyle(a) : null; const ring = !!cs && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none'));
  return { key: p?.dataset.key ?? (p ? 'mix' : null), row: row?.dataset.row ?? null, tag: a?.tagName ?? null, role: a?.getAttribute('role') ?? null, ring, visible: !!a?.matches?.(':focus-visible') }`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported onto a track and the project saved', !!src, { rate: project?.music?.sampleRate })

  const ins = newInsert('mb1', 'multiband')
  ins.params = fullParams('multiband', ins.params)
  for (let n = 1; n <= 5; n++) ins.params[mbBandParam(n) + 1] = 1 // every band off ...
  ins.params[mbBandParam(1)] = -40; ins.params[mbBandParam(1) + 1] = 4 // ... except the low band: -40 dB, 4:1
  project.music.tracks = [{ ...src, id: 'mb-bass', name: 'Bass', pan: 0, gainDb: 0, inserts: [ins] }]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  out.nullDevice = await nullClock()
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="mb-bass"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Bass strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="mb-bass"]')`, 10000))
  out.chip = await app.ev(`return document.querySelector('[data-testid="mixer-strip"][data-track-id="mb-bass"] [data-testid="mixer-chip"]')?.textContent.trim() ?? null`)
  check('the strip chip reads "Multi" (plus the active dot)', /^Multi\b/.test(out.chip ?? ''), out.chip)

  const mixWav = path.join(scratch, 'mix.wav')
  out.export = await exportMix(mixWav)
  check('mix export with the multiband compressor done', out.export.ok, { ...out.export, nullClock: out.nullBeforeExport })
  if (out.export.ok) {
    const lv = (f) => ({ low: toneDb(f, 60, 3, 5), high: toneDb(f, 5000, 3, 5) })
    const a = lv(wav), b = lv(mixWav)
    out.levels = { source: a, exported: b, lowChange: b.low - a.low, highChange: b.high - a.high }
    console.log(`60 Hz ${a.low.toFixed(2)} -> ${b.low.toFixed(2)} dBFS (${(b.low - a.low).toFixed(2)} dB); 5 kHz ${(b.high - a.high).toFixed(3)} dB`)
    check('exported 60 Hz turned down by 12-26 dB (low band 4:1 at -40 dB)', out.levels.lowChange < -12 && out.levels.lowChange > -26, out.levels)
    check('the 5 kHz tone keeps its level within 0.3 dB', Math.abs(out.levels.highChange) < 0.3, out.levels)
  }
  await app.ev(`document.querySelector('[data-testid="render-mix-dialog"]')?.closest('.ui-dialog')?.querySelector('[aria-label^="Close"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="mb-bass"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  if (!(await poll(editorState, 3000))) await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="multiband"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.editor = await poll(editorState, 8000)
  check('editor: band drawing with 3 bands / 2 crossovers, 20 controls (bands, 2 crossovers, 3 x 5 band controls, look-ahead, output)',
    out.editor?.bands === '3' && out.editor?.crossovers === 2 && out.editor?.keys.length === 20 && !out.editor.keys.includes('x3') && !out.editor.keys.includes('b4ratio'), out.editor)
  check('editor inside the dialog', out.editor?.inside)
  // M1: frequency axis + crossover values on the drawing; M2: general / crossovers / one row per band, no crossover in a band row
  check('M1 drawing: 100 Hz / 1 kHz / 10 kHz ticks and the crossover values 150 Hz / 1.5 kHz', JSON.stringify(out.editor?.ticks) === '["100 Hz","1 kHz","10 kHz"]' && JSON.stringify(out.editor?.xlabels) === '["150 Hz","1.5 kHz"]', { ticks: out.editor?.ticks, x: out.editor?.xlabels })
  const rows3 = out.editor?.rows ?? []
  check('M2 rows: general, Crossovers, Band 1..3 (5 controls each, no crossover in a band row)',
    rows3.map((r) => r.row).join() === 'general,crossovers,band1,band2,band3' && rows3.slice(2).every((r, i) => r.head === `Band ${i + 1}` && r.keys.length === 5 && r.keys.every((k) => !/^x\d/.test(k))) && rows3[1].keys.join() === 'x1,x2', rows3)

  const playOnce = async (ms) => {
    await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
    const gr = { min: 0, live: false, drawW: [] }
    for (const end = Date.now() + ms; Date.now() < end;) {
      const g = await app.ev(`const m = document.querySelector('[data-testid="fx-gr"]'); const v = m?.querySelector('.fx-gr-value')?.textContent ?? null; const s = document.querySelector('[data-testid="fx-mb-bands"]'); return { live: m?.dataset.live === 'true', db: v === null ? null : parseFloat(v), w: s ? +s.getBoundingClientRect().width.toFixed(1) : null }`).catch(() => null)
      if (g) { gr.live ||= g.live; if (typeof g.db === 'number') { gr.min = Math.min(gr.min, g.db); if (g.live) gr.drawW.push(g.w) } }
      await wait(80)
    }
    return gr
  }
  const stop = () => app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.gr = await playOnce(5000)
  const grShot = path.join(shotsDir, `strip-multiband-gr-${size}.png`)
  await app.shot(grShot)
  await stop()
  check('while it plays the GR meter shows a live reduction (<= -6 dB, the low band)', out.gr.live && out.gr.min <= -6, { min: out.gr.min, live: out.gr.live })
  // M3: the drawing keeps its width whether or not the meter shows a value
  out.widths = { noGr: out.editor?.drawW, withGr: [...new Set(out.gr.drawW)] }
  check('M3 drawing width equal (±1 px) with and without a GR value', out.widths.withGr.length > 0 && out.widths.withGr.every((w) => Math.abs(w - out.widths.noGr) <= 1), out.widths)

  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-multiband"]')?.scrollIntoView({ block: 'nearest' }); return true`)
    const f = path.join(shotsDir, `strip-multiband-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
    // GR in every theme: play briefly, shoot while the meter is live
    await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
    await poll(`return document.querySelector('[data-testid="fx-gr"]')?.dataset.live === 'true'`, 4000)
    await wait(600)
    const g = path.join(shotsDir, `strip-multiband-gr-${t.id}-${size}.png`)
    await app.shot(g)
    out.shots.push(g)
    await stop()
  }
  await app.ev(look(THEMES[0]))
  check('7 theme shots of the editor + 7 with live GR', out.shots.length === 14 && out.shots.every((f) => existsSync(f)))

  // Real-key Tab walk from the Bands choice through the rows: logical order (rows never go back) and a visible focus ring
  await app.ev(`const t = document.querySelector('[data-testid="fx-editor"] [data-key="bands"] [role="tab"][aria-selected="true"]') ?? document.querySelector('[data-testid="fx-editor"] [data-key="bands"] [role="tab"]'); t?.focus(); t?.scrollIntoView({ block: 'center' }); return !!t`)
  const kb = await keys(size === '1366x768' ? 9401 : 9402)
  out.walk = [await app.ev(focusState)]
  try {
    for (let i = 0; i < 12; i++) {
      await kb.press('Tab', 'Tab', 9)
      out.walk.push(await app.ev(focusState))
      if (i === 6) await app.shot(path.join(shotsDir, `strip-multiband-tab-${size}.png`))
    }
  } finally { kb.close() }
  const ORDER = ['general', 'crossovers', 'band1', 'band2', 'band3']
  const idx = out.walk.map((w) => ORDER.indexOf(w.row))
  check('Tab walk: Bands -> general row -> Crossovers -> Band 1 -> Band 2, in order, focus ring visible on every stop',
    idx.every((v, i) => v >= 0 && (i === 0 || v >= idx[i - 1])) && idx.at(-1) >= 3 && out.walk.slice(1).every((w) => w.ring && w.visible), out.walk.map((w) => `${w.row}:${w.key}:${w.ring ? 'ring' : 'NO'}`))
  await app.ev(`document.activeElement?.blur?.(); return true`)

  // 5 bands: one change in the project, all bands' controls shown; Ctrl Z gives 3 back.
  await app.ev(`[...document.querySelectorAll('[data-testid="fx-editor"] [data-key="bands"] [role="tab"]')].find((b) => b.textContent.trim() === '5')?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.five = await app.ev(editorState)
  const f5 = mbOf(await saved())
  check('5 bands: stored, 4 crossovers drawn, 32 controls', f5 && fullParams('multiband', f5.params)[0] === 5 && out.five?.crossovers === 4 && out.five?.keys.length === 32, { bands: f5 && fullParams('multiband', f5.params)[0], five: out.five })
  const rows5 = out.five?.rows ?? []
  check('5 bands: Crossovers row x1..x4 and Band 1..5 rows', rows5.length === 7 && rows5[1].keys.join() === 'x1,x2,x3,x4' && rows5.at(-1).head === 'Band 5', rows5.map((r) => `${r.head}:${r.keys.length}`))
  const shot5 = path.join(shotsDir, `strip-multiband-5bands-${size}.png`)
  await app.ev(`document.querySelector('[data-testid="fx-multiband"]')?.scrollIntoView({ block: 'nearest' }); return true`)
  await app.shot(shot5)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-mb-params"] [data-row="band3"]')?.scrollIntoView({ block: 'center' }); return true`)
    await app.shot(path.join(shotsDir, `strip-multiband-5bands-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
  const u = mbOf(await saved())
  out.undo = await app.ev(editorState)
  check('Ctrl Z: 3 bands again (one undo step)', u && fullParams('multiband', u.params)[0] === 3 && out.undo?.keys.length === 20, { bands: u && fullParams('multiband', u.params)[0] })
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, levels: out.levels, gr: out.gr, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
