// check: oneoff owner=UIREVIEW-R12b-EP2-modulation retire-after=1.6.13
// UI review evidence for the Modulation dialog (Mixer › Modulation…): a project with four modulators (LFO following the tempo,
// Envelope triggered by a MIDI track with a removed target, 16-step sequence, MIDI source CC 74) so the list scrolls; shots of
// every card kind in mirage, the Steps card in 7 themes; slider bar widths; a real-key walk (Tab order, arrows on Depth, Esc).
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-uir-mod-'))
const wav = path.join(scratch, 'tone.wav')
const projectFile = path.join(scratch, 'uir-mod.montage.json')
const SR = 48000
{
  const frames = SR * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.25 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9417 : 9418, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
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
const shot = async (name) => { const f = path.join(shotsDir, `uireview-mixer-modulation-${name}-${size}.png`); await app.shot(f); out.shots.push(path.basename(f)) }
const DLG = '[data-testid="modulation-dialog"]'
const CARD = `${DLG} [data-testid="mod-card"]`
const openDialog = async () => {
  if (await app.ev(`return !!document.querySelector('${DLG}')`)) return true
  await app.ev(`document.querySelector('[data-testid="mixer-modulation"]')?.click(); return true`)
  return poll(`return !!document.querySelector('${DLG}')`, 5000)
}
const scrollTo = (i) => app.ev(`const c = document.querySelectorAll('${CARD}')[${i}]; const l = document.querySelector('${DLG} .mod-list'); if (!c || !l) return null; l.scrollTop = c.offsetTop - l.offsetTop; await new Promise((r) => setTimeout(r, 400)); return l.scrollTop`)

// Real key presses through DevTools (Input.dispatchKeyEvent), so Tab moves focus and :focus-visible applies.
async function keys() {
  const ts = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker') && !/picker|#view|#popout|[?&]view=/i.test(t.url))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk, shift = false) => {
    const modifiers = shift ? 8 : 0
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers })
    await wait(150)
  }
  return { press, close: () => ws.close() }
}
const focusName = `const a = document.activeElement; if (!a) return 'none'; const lab = a.closest('label')?.textContent?.trim() || a.getAttribute('aria-label') || a.labels?.[0]?.textContent?.trim() || (a.textContent || '').trim(); return [a.tagName.toLowerCase() + (a.type ? ':' + a.type : ''), a.dataset?.testid || '', lab.slice(0, 40), a.closest('${DLG}') ? 'in' : 'OUT', getComputedStyle(a).outlineStyle !== 'none' || getComputedStyle(a).boxShadow !== 'none' ? 'ring' : 'no-ring'].join('|')`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported and the project saved', !!src)
  project.music.tracks = [
    { ...src, id: 'vl', name: 'Lead vocal', gainDb: 0 },
    { ...src, id: 'vr', name: 'Backing guitars', gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-r` })) },
    { ...src, id: 'vk', name: 'Keys', type: 'midi', clips: [] }
  ]
  project.music.modulators = [
    { id: 'm-lfo', name: 'LFO 1', kind: 'lfo', bipolar: true, shape: 'sine', rateBeats: 4, phase: 0, targets: [{ track: 'vl', prop: 'volume', depth: 0.25 }, { track: 'vr', prop: 'pan', depth: -0.5, curve: 'exp' }] },
    { id: 'm-env', name: 'Envelope 1', kind: 'envelope', bipolar: false, attackSec: 0.01, decaySec: 0.2, sustain: 0.6, releaseSec: 0.3, trigger: { track: 'vk' },
      targets: [{ track: 'vr', prop: 'volume', depth: 0.5 }, { track: 'vl', prop: 'insertParam', param: { slot: 'gone-slot', key: 'freq' }, depth: 0.4 }] },
    { id: 'm-step', name: 'Step sequence 1', kind: 'step', bipolar: false, stepBeats: 0.25, steps: Array.from({ length: 16 }, (_, i) => (i % 4) / 3), targets: [{ track: 'master', prop: 'volume', depth: 0.3 }] },
    { id: 'm-midi', name: 'MIDI source 1', kind: 'midi', bipolar: false, source: { track: 'vk', signal: 'cc', number: 74 }, targets: [{ track: 'vl', prop: 'pan', depth: 0.6, curve: 'log' }] }
  ]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

  check('Modulation… opens the dialog', await openDialog())
  out.cards = await app.ev(`return [...document.querySelectorAll('${CARD}')].map((c) => ({ name: c.querySelector('.mod-name')?.textContent, badge: c.querySelector('.mod-head')?.innerText.split('\\n').slice(1, 2)[0], notices: [...c.querySelectorAll('[role="status"], .ui-notice, [class*="notice"]')].map((n) => n.textContent.trim()).filter(Boolean), targets: [...c.querySelectorAll('.mod-target-name')].map((t) => t.textContent) }))`)
  check('four cards (LFO, Envelope, Steps, MIDI)', out.cards?.length === 4, out.cards)
  out.geometry = await app.ev(`const d = document.querySelector('${DLG}').closest('[role="dialog"]') ?? document.querySelector('${DLG}'); const r = d.getBoundingClientRect(); const l = document.querySelector('${DLG} .mod-list');
    const bars = [...document.querySelectorAll('${DLG} input[type="range"]')].map((x) => { const lab = x.closest('.ui-slider')?.querySelector('label, .ui-slider-label, span')?.textContent?.trim() ?? x.getAttribute('aria-label'); return lab + ':' + Math.round(x.getBoundingClientRect().width) });
    // per slider: does the value readout overlap a neighbouring slider's label or leave its card? (step/envelope collisions)
    const boxes = (sel) => [...document.querySelectorAll('${DLG} ' + sel)].map((e) => e.getBoundingClientRect());
    const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    const labels = boxes('.ui-slider > .ui-label'); const reads = boxes('.ui-slider-readout');
    const collide = reads.filter((rd) => labels.some((lb) => hit(rd, lb))).length;
    const clipped = [...document.querySelectorAll('${DLG} .ui-slider-readout')].filter((e) => { const c = e.closest('.mod-card').getBoundingClientRect(); const b = e.getBoundingClientRect(); return b.right > c.right + 0.5 || e.scrollWidth > e.clientWidth + 1 }).length;
    const wrapped = [...document.querySelectorAll('${DLG} .ui-slider > .ui-label')].filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > 24).length;
    const removes = [...document.querySelectorAll('${DLG} [data-testid="mod-remove"], ${DLG} [data-testid="mod-target-remove"]')].map((b) => b.dataset.testid + '=' + b.textContent.trim() + '|' + (b.getAttribute('aria-label') ?? ''));
    return { dialog: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], win: [innerWidth, innerHeight], inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, list: { client: l.clientHeight, scroll: l.scrollHeight, clientW: l.clientWidth, scrollW: l.scrollWidth }, bars, collide, clipped, wrapped, removes, backdrop: !!document.querySelector('.ui-dialog-backdrop, .modal-backdrop, [class*="backdrop"]') }`)
  check('dialog inside the window, list scrolls', out.geometry?.inside && out.geometry.list.scroll > out.geometry.list.client, out.geometry)
  check('no horizontal overflow in the list (scrollWidth <= clientWidth)', out.geometry?.list.scrollW <= out.geometry?.list.clientW, out.geometry?.list)
  const barW = (name) => (out.geometry?.bars ?? []).filter((b) => b.startsWith(name + ':')).map((b) => Number(b.split(':')[1]))
  check('Depth and Controller bars >= 140 px', barW('Depth').length > 0 && barW('Depth').every((w) => w >= 140) && barW('Controller').length === 1 && barW('Controller')[0] >= 140, { depth: barW('Depth'), controller: barW('Controller') })
  check('slider values never touch a label, never clipped; labels on one line', out.geometry?.collide === 0 && out.geometry?.clipped === 0 && out.geometry?.wrapped === 0, { collide: out.geometry?.collide, clipped: out.geometry?.clipped, wrapped: out.geometry?.wrapped })
  check('header "Remove modulator" differs from the target-row action', out.geometry?.removes.some((s) => s.startsWith('mod-remove=Remove modulator')) && out.geometry.removes.filter((s) => s.startsWith('mod-target-remove=')).every((s) => /\|Stop modulating /.test(s)), out.geometry?.removes)
  check('removed target named in plain words', out.cards?.some((c) => c.targets.some((t) => /^Removed (effect|plugin) /.test(t))) && !out.cards?.some((c) => c.targets.some((t) => /insertParam|insertMix|pluginParam|pluginMix/.test(t))), out.cards?.map((c) => c.targets))
  out.notes = await app.ev(`const m = document.querySelector('[data-testid="mod-trigger"]'); const s = document.querySelector('[data-testid="mod-signal"]'); return { trigger: m ? m.options[m.selectedIndex]?.text : null, signal: s ? s.options[s.selectedIndex]?.text : null, gone: [...document.querySelectorAll('${DLG} .mod-why')].map((x) => x.textContent) }`)
  check('envelope trigger "Notes on Keys", MIDI signal CC', out.notes?.trigger === 'Notes on Keys' && /CC/.test(out.notes?.signal ?? ''), out.notes)

  await shot('top-mirage')
  for (const [i, n] of [[1, 'envelope'], [2, 'steps'], [3, 'midi']]) { await scrollTo(i); await shot(`${n}-mirage`) }
  await scrollTo(2)
  for (const t of THEMES.slice(1)) { await app.ev(look(t)); await shot(`steps-${t.id}`) }
  await app.ev(look(THEMES[0]))

  // Keyboard: focus on open, Tab order inside the dialog, arrows on Depth, Esc closes and gives focus back.
  await app.ev(`document.querySelector('${DLG}').closest('[role="dialog"]')?.querySelector('[aria-label*="lose" i]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="mixer-modulation"]'); b.focus(); return true`)
  const k = await keys()
  await k.press('Enter', 'Enter', 13)
  await app.ev(`if (!document.querySelector('${DLG}')) document.querySelector('[data-testid="mixer-modulation"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.focusOnOpen = await app.ev(focusName)
  out.tabs = []
  for (let i = 0; i < 18; i++) { await k.press('Tab', 'Tab', 9); out.tabs.push(await app.ev(focusName)) }
  check('Tab stays inside the dialog (18 presses)', out.tabs.every((t) => t.includes('|in|') || t.includes('|in')) && !out.tabs.some((t) => t.includes('OUT')), out.tabs)
  out.tabsVisibleRing = out.tabs.filter((t) => t.endsWith('ring')).length
  await shot('keyboard-focus-mirage')
  const before = await app.ev(`const r = document.querySelector('${CARD} [data-testid="mod-target"] input[type="range"]'); r.focus(); return r.value`)
  await k.press('ArrowRight', 'ArrowRight', 39)
  await k.press('ArrowRight', 'ArrowRight', 39)
  const after = await app.ev(`return document.activeElement?.value ?? null`)
  out.depthKeys = { before, after }
  check('ArrowRight on Depth moves it', Number(after) > Number(before), out.depthKeys)
  await k.press('Escape', 'Escape', 27)
  await wait(500)
  out.escape = await app.ev(`return { open: !!document.querySelector('${DLG}'), focus: document.activeElement?.dataset?.testid || document.activeElement?.tagName }`)
  check('Esc closes the dialog', out.escape && !out.escape.open, out.escape)
  k.close()
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `uireview-mixer-modulation-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED')
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
