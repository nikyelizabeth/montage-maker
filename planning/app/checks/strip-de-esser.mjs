// check: regression owner=R12b-strip-finish retire-after=1.6.14
// De-esser in the real app: a track with a De-esser (default: Split, 6 kHz, -30 dB, range 6 dB) exports a mix whose 8 kHz
// "s" bursts are turned down while the 300 Hz "voice" keeps its level; in "Effects on Voice" the editor shows the six controls
// and the readout; picking Mode Wideband is one undo step (Ctrl Z gives Split back). Shots of the editor in all 7 themes.
// Material: one stereo WAV (both channels: 300 Hz at -12 dBFS throughout, 8 kHz bursts at -10 dBFS at 1.0-1.4 s, 3.0-3.4 s
// and 5.0-5.4 s), imported once; the saved project gets the De-esser on that track and is reopened.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/strip-de-esser.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, fullParams } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-de-esser-'))
const wav = path.join(scratch, 'voice-with-s.wav')
const projectFile = path.join(scratch, 'de-esser.montage.json')
const mixFile = path.join(scratch, 'Mix de-esser.wav')
const SR = 48000
const SECONDS = 6
const burst = (t) => (t >= 1 && t < 1.4) || (t >= 3 && t < 3.4) || (t >= 5 && t < 5.4)
{
  const frames = SR * SECONDS
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.sin((2 * Math.PI * 300 * i) / SR) * 0.251 + (burst(i / SR) ? Math.sin((2 * Math.PI * 8000 * i) / SR) * 0.316 : 0)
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
const app = await startFresh({ port: size === '1366x768' ? 9397 : 9398, env })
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
/** Real key presses in the app window through DevTools (Input.dispatchKeyEvent). */
async function keys(a) {
  const ts = await (await fetch(`http://127.0.0.1:${a.port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk) => {
    // Space needs a keyDown with text so a focused button is activated (rawKeyDown alone sends no click)
    await send('Input.dispatchKeyEvent', key === ' ' ? { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text: ' ', unmodifiedText: ' ' } : { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk })
    await wait(150)
  }
  return { press, close: () => ws.close() }
}
// Focus ring of the focused element (outline or box-shadow), as the user sees it.
const FOCUS_INFO = `const a = document.activeElement; if (!a || a === document.body) return { body: true }; const cs = getComputedStyle(a);
  const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  return { tag: a.tagName, role: a.getAttribute('role'), label: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40), ring: !!ring }`
const deOf = (p) => p?.music?.tracks.find((t) => t.id === 'de-voice')?.inserts?.[0]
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
const editorState = `const ed = document.querySelector('[data-testid="fx-editor"]'); if (!ed || !ed.querySelector('[data-key="freq"]')) return null;
  const mode = ed.querySelector('[data-key="mode"] [role="tab"][aria-selected="true"]')?.textContent.trim() ?? null;
  const r = ed.getBoundingClientRect(); const d = ed.closest('.ui-dialog')?.getBoundingClientRect();
  return { keys: [...ed.querySelectorAll('[data-testid="fx-param"]')].map((p) => p.dataset.key), mode, listen: ed.querySelector('[data-key="listen"] [role="switch"]')?.getAttribute('aria-checked') ?? null,
    readout: document.querySelector('[data-testid="fx-deess"]')?.textContent ?? null, inside: !!(d && r.left >= d.left - 1 && r.right <= d.right + 1) }`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported onto a track and the project saved', !!src, { rate: project?.music?.sampleRate })

  project.music.tracks = [{ ...src, id: 'de-voice', name: 'Voice', pan: 0, gainDb: 0, inserts: [newInsert('de1', 'deEsser')] }]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  out.nullDevice = await nullClock()
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="de-voice"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Voice strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="de-voice"]')`, 10000))
  out.chip = await app.ev(`return document.querySelector('[data-testid="mixer-strip"][data-track-id="de-voice"] [data-testid="mixer-chip"]')?.textContent.trim() ?? null`)
  check('the strip chip reads "De-ess" (not the saved id)', out.chip === 'De-ess', out.chip)

  // Export with the de-esser at its defaults (Split).
  const splitWav = path.join(scratch, 'split.wav')
  out.exportSplit = await exportMix(splitWav)
  check('mix export with the de-esser done', out.exportSplit.ok, { ...out.exportSplit, nullClock: out.nullBeforeExport })
  if (out.exportSplit.ok) {
    const lv = (f) => ({ s: toneDb(f, 8000, 3.1, 3.35), voice: toneDb(f, 300, 3.1, 3.35), voiceQuiet: toneDb(f, 300, 2.0, 2.8) })
    const a = lv(wav), b = lv(splitWav)
    out.levels = { source: a, exported: b, sDrop: a.s - b.s, voiceChange: b.voice - a.voice, quietChange: b.voiceQuiet - a.voiceQuiet }
    console.log(`8 kHz burst: ${a.s.toFixed(2)} -> ${b.s.toFixed(2)} dBFS (${(b.s - a.s).toFixed(2)} dB); 300 Hz under it ${(b.voice - a.voice).toFixed(3)} dB, between bursts ${(b.voiceQuiet - a.voiceQuiet).toFixed(3)} dB`)
    check('exported "s" bursts are turned down by 3-7 dB (range 6 dB)', out.levels.sDrop > 3 && out.levels.sDrop < 7, out.levels)
    check('the 300 Hz voice keeps its level within 0.3 dB (under the burst and between bursts)', Math.abs(out.levels.voiceChange) < 0.3 && Math.abs(out.levels.quietChange) < 0.3, out.levels)
  }
  await app.ev(`document.querySelector('[data-testid="render-mix-dialog"]')?.closest('.ui-dialog')?.querySelector('[aria-label^="Close"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  // Open "Effects on Voice" with the De-esser's editor.
  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="de-voice"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  if (!(await poll(editorState, 3000))) await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="deEsser"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.editor = await poll(editorState, 8000)
  check('editor: Frequency, Threshold, Range, Release, Mode, Listen; Split; Listen off; readout', JSON.stringify(out.editor?.keys) === JSON.stringify(['freq', 'threshold', 'range', 'release', 'mode', 'listen']) && out.editor?.mode === 'Split' && out.editor?.listen === 'false' && out.editor?.readout === 'Cuts the highs above 6 kHz by up to 6.0 dB when they pass -30.0 dB', out.editor)
  out.freqText = await app.ev(`return { knob: document.querySelector('[data-testid="fx-editor"] [data-key="freq"]')?.textContent ?? null, readout: document.querySelector('[data-testid="fx-deess"]')?.textContent ?? null }`)
  check('Frequency reads the same in knob and readout ("6 kHz")', /6 kHz/.test(out.freqText?.knob ?? '') && /above 6 kHz/.test(out.freqText?.readout ?? ''), out.freqText)
  out.layout = await app.ev(`const ed = document.querySelector('[data-testid="fx-editor"]'); const c = (k) => { const r = ed.querySelector('[data-key="' + k + '"]').getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), cx: Math.round(r.left + r.width / 2) } };
    const sw = ed.querySelector('[data-key="listen"] [role="switch"]').getBoundingClientRect();
    return { range: c('range'), listen: c('listen'), mode: c('mode'), mix: (() => { const r = ed.querySelector('[data-testid="fx-mix"]').getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top) } })(),
      caption: ed.querySelector('[data-key="listen"] .ui-segmented-label')?.textContent ?? null, title: ed.querySelector('[data-key="listen"] [title]')?.getAttribute('title') ?? null, switchCx: Math.round(sw.left + sw.width / 2) }`)
  check('second row: Listen sits in the Range column with caption "Detector" and its tooltip; Mode | Listen | Dry/wet on one row',
    out.layout && out.layout.listen.l === out.layout.range.l && out.layout.caption === 'Detector' && out.layout.title === 'Hear only what the de-esser detects' && out.layout.mode.t === out.layout.listen.t && out.layout.mix.t === out.layout.listen.t && out.layout.mix.l > out.layout.listen.l, out.layout)

  // Live gain reduction while the "s" bursts play (null clock, real time): the GR meter beside the readout moves.
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  out.gr = { min: 0, live: false, samples: 0 }
  const grShot = path.join(shotsDir, `strip-de-esser-gr-${size}.png`)
  for (const end = Date.now() + 7000; Date.now() < end;) {
    const g = await app.ev(`const m = document.querySelector('[data-testid="fx-gr"]'); const v = m?.querySelector('.fx-gr-value')?.textContent ?? null; return { live: m?.dataset.live === 'true', db: v === null ? null : parseFloat(v) }`).catch(() => null)
    if (g) {
      out.gr.samples++
      out.gr.live ||= g.live
      if (typeof g.db === 'number' && g.db < out.gr.min) {
        out.gr.min = g.db
        if (g.db <= -1 && !out.gr.shot) { await app.shot(grShot); out.gr.shot = path.basename(grShot); out.gr.shotDb = g.db }
      }
    }
    await wait(60)
  }
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('while the s-bursts play the GR meter shows a live, non-zero reduction (<= -1 dB, range 6)', out.gr.live && out.gr.min <= -1 && out.gr.min >= -6.5 && !!out.gr.shot, out.gr)
  check('editor inside the dialog', out.editor?.inside)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-deess"]')?.scrollIntoView({ block: 'nearest' }); return true`)
    const f = path.join(shotsDir, `strip-de-esser-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('7 theme shots of the editor', out.shots.length === 7 && out.shots.every((f) => existsSync(f)))

  // Mode Wideband: one change in the project; Ctrl Z gives Split back.
  await app.ev(`[...document.querySelectorAll('[data-testid="fx-editor"] [data-key="mode"] [role="tab"]')].find((b) => b.textContent.trim() === 'Wideband')?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.wide = await app.ev(editorState)
  const w = deOf(await saved())
  check('Wideband: stored as mode 1, readout says "the whole signal"', w && fullParams('deEsser', w.params)[4] === 1 && /whole signal/.test(out.wide?.readout ?? ''), { params: w?.params, readout: out.wide?.readout })
  await app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
  const u = deOf(await saved())
  check('Ctrl Z: Split again (one undo step)', u && fullParams('deEsser', u.params)[4] === 0, { params: u?.params })

  // Keyboard (real key presses through DevTools): from Release, Tab reaches Mode, ArrowRight picks Wideband, Tab reaches
  // Listen, Space turns it on; the focused control shows a focus ring.
  const kb = await keys(app)
  try {
    await app.ev(`document.querySelector('[data-testid="fx-editor"] [data-key="release"] [tabindex], [data-testid="fx-editor"] [data-key="release"] input, [data-testid="fx-editor"] [data-key="release"] [role="slider"]')?.focus(); return true`)
    const inKey = (k) => `return !!document.activeElement?.closest('[data-testid="fx-editor"] [data-key="${k}"]')`
    for (let i = 0; i < 4 && !(await app.ev(inKey('mode'))); i++) await kb.press('Tab', 'Tab', 9)
    out.kbMode = await app.ev(`${FOCUS_INFO.replace('return { tag', 'const inMode = !!a.closest(\'[data-key="mode"]\'); return { inMode, tag')}`)
    await kb.press('ArrowRight', 'ArrowRight', 39)
    await wait(600)
    out.kbModeAfter = await app.ev(editorState)
    for (let i = 0; i < 4 && !(await app.ev(inKey('listen'))); i++) await kb.press('Tab', 'Tab', 9)
    out.kbListen = await app.ev(FOCUS_INFO)
    await kb.press(' ', 'Space', 32)
    await wait(600)
    out.kbListenAfter = await app.ev(editorState)
    const focusShot = path.join(shotsDir, `strip-de-esser-focus-${size}.png`)
    await app.shot(focusShot)
    out.focusShot = path.basename(focusShot)
    out.kbFocusAfter = await app.ev(FOCUS_INFO)
  } finally { kb.close() }
  check('keyboard: Tab reaches Mode with a focus ring', out.kbMode?.inMode && out.kbMode?.ring, out.kbMode)
  check('keyboard: ArrowRight selects Wideband', out.kbModeAfter?.mode === 'Wideband', out.kbModeAfter)
  check('keyboard: Tab reaches Listen, Space turns it on, focus ring visible', out.kbListen?.role === 'switch' &&out.kbListenAfter?.listen === 'true' && out.kbFocusAfter?.ring && out.kbFocusAfter?.role === 'switch', { listen: out.kbListen, after: out.kbListenAfter, focus: out.kbFocusAfter })
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, levels: out.levels, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
