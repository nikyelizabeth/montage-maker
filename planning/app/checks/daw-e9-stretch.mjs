// DAW-E9 in-app check: add a 2 s tone in a new Music project, select the clip, set Stretch 2 in the Clip inspector, Apply, and read
// the render summary (output length in samples) + the clip length; then Undo (one step) restores the 2 s clip.
// Screenshot: planning/app/shots/daw-e9-stretch.png (Clip inspector with the Stretch & pitch controls and the summary).
// FIX-DAW-E9-review: asserts the ratio input, Apply and summary are inside the lower panel together (1366x768), the heading and
// "Remove stretch" label, then shoots all 7 themes (daw-e9-stretch-<theme>-1366x768.png), a focus shot and a 1440x900 shot.
// DAW-E9b: then adds a warp marker at the playhead (1 s), moves it to 1.5 s, stretches to 2.5x and applies (summary 240000
// samples, Length 5 s); the theme shots include the marker row. Two undos go back to the 2 s original.
// Run via planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-e9')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone2s.wav')
{
  const sr = 48000
  const frames = sr * 2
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

const out = {}
const size = process.env.E9_SIZE ?? '1366x768'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const key = (k, extra = '', ms = 700) => app.ev(`
  const t = document.activeElement ?? document.body
  t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const clipText = () => app.ev(`return (document.querySelector('[data-testid="inspector-clip"]')?.innerText ?? '').replace(/\\s+/g, ' ').match(/Length [0-9.]+ s/)?.[0] ?? null`)
const jobs = () => app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ title: x.title, status: x.status }))`)
const selectClip = () => app.ev(`
  const el = document.querySelector('[data-testid="music-clip"]')
  const r = el.getBoundingClientRect()
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
  await new Promise((r) => setTimeout(r, 600)); return true`)
const setNumber = (sel, v) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(String(v))})
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 300)); return el.value`)
// a shot at another viewport size in ONE DevTools session (the metrics override ends with the session; same as the G2 check)
const shotAtSize = async (file, width, height) => {
  const t = (await app.targets())[0]
  if (!t) return null
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
    await wait(900)
    const vp = (await send('Runtime.evaluate', { expression: '[innerWidth, innerHeight]', returnByValue: true })).result?.result?.value
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    await send('Emulation.clearDeviceMetricsOverride')
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return { file: path.basename(file), viewport: vp }
  } finally { ws.close() }
}
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await selectClip()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.lengthBefore = await clipText()
  out.qualityOptions = await app.ev(`return [...(document.querySelector('[data-testid="insp-clip-stretch-quality"]')?.options ?? [])].map((o) => o.textContent)`)
  out.ratioValue = await setNumber('[data-testid="insp-clip-stretch-ratio"]', 2)
  out.applyEnabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-stretch-apply"]')?.disabled === false`)
  // Waits for a NEW summary or problem text after Apply (the previous summary text is passed in so a stale one is not read).
  const applyAndRead = async (prev) => {
    await click('[data-testid="insp-clip-stretch-apply"]', 300)
    return app.ev(`
    const deadline = Date.now() + 30000
    while (Date.now() < deadline) {
      const s = document.querySelector('[data-testid="insp-clip-stretch-summary"]')?.textContent
      const p = document.querySelector('[data-testid="insp-clip-stretch-problem"]')?.textContent
      if (p) return 'PROBLEM: ' + p
      if (s && s !== ${JSON.stringify(prev ?? '')}) return s
      await new Promise((r) => setTimeout(r, 300))
    }
    return null`)
  }
  out.summary = await applyAndRead(null)
  // UIREVIEW-DAW-E9-fix: the first Apply can run before the audio engine is up ("engine not ready"); retry once after a pause.
  if (/^PROBLEM: .*not ready/i.test(out.summary ?? '')) { out.firstApplyProblem = out.summary; await wait(4000); out.summary = await applyAndRead(null) }
  out.lengthAfter = await clipText()
  // DAW-E9b cp3: warp marker. Playhead 2 beats forward (1 s at 120 bpm, inside the 4 s clip), Add marker, move it to 1.5 s and
  // stretch to 2.5x; Apply re-renders and the summary shows the new length (2 s -> 5 s = 240000 samples).
  await app.ev(`document.activeElement?.blur(); return true`)
  for (let i = 0; i < 2; i++) await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.warp = { playhead: await app.ev(`return document.querySelector('[data-testid="transport-time"]')?.textContent ?? null`) }
  out.warp.addEnabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-warp-add"]')?.disabled === false`)
  await click('[data-testid="insp-clip-warp-add"]', 500)
  out.warp.note = await app.ev(`return document.querySelector('[data-testid="insp-clip-warp-note"]')?.textContent ?? null`)
  out.warp.rowBefore = await app.ev(`return (document.querySelector('[data-testid="insp-clip-warp-row-0"]')?.innerText ?? '').replace(/\\s+/g, ' ').trim() || null`)
  out.warp.target = await setNumber('[data-testid="insp-clip-warp-target-0"]', 1.5)
  out.warp.ratio = await setNumber('[data-testid="insp-clip-stretch-ratio"]', 2.5)
  out.warp.problem = await app.ev(`return document.querySelector('[data-testid="insp-clip-warp-problem"]')?.textContent ?? null`)
  out.warp.applyEnabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-stretch-apply"]')?.disabled === false`)
  out.warp.summary = await applyAndRead(out.summary)
  out.warp.lengthAfter = await clipText()
  out.warp.rowAfter = await app.ev(`return { label: (document.querySelector('[data-testid="insp-clip-warp-row-0"]')?.innerText ?? '').replace(/\\s+/g, ' ').trim(), target: document.querySelector('[data-testid="insp-clip-warp-target-0"]')?.value ?? null }`)
  // DAW-E9b cp4: Ctrl K "Stretch and pitch…" (music.clipStretch) puts focus on the Stretch field.
  await app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]')).click(); return true`)
  await wait(400)
  out.search = await app.ev(`
    const i = document.querySelector('.cmd-search input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Stretch and pitch')
    i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes('Stretch and pitch'))
    if (!opt) return { found: false }
    const disabled = opt.getAttribute('aria-disabled') === 'true'
    opt.click()
    await new Promise((r) => setTimeout(r, 600))
    return { found: true, disabled, focused: document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null }`)
  out.searchOk = !!(out.search?.found && !out.search.disabled && out.search.focused === 'insp-clip-stretch-ratio')
  await app.ev(`document.activeElement?.blur(); return true`)
  out.warp.ok = !!(out.warp.addEnabled && /240000 samples/.test(out.warp.summary ?? '') && out.warp.lengthAfter === 'Length 5 s' && Number(out.warp.rowAfter?.target) === 1.5)
  out.jobs = await jobs()
  out.derivedFiles = (() => { try { return readdirSync(path.join(app.userData ?? '', 'derived-audio')) } catch { return 'unknown userData' } })()
  // FIX-DAW-E9-review M1: scroll the "Stretch & pitch" heading to the top of the lower panel; the ratio input, Apply and the summary
  // must then all lie inside the panel's visible rect (no scrolling between input and Apply).
  const reveal = () => app.ev(`
    const g = document.querySelector('[data-testid="clip-stretch"]')?.closest('details')
    const head = g?.querySelector('summary')
    let scroller = g?.parentElement
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement
    scroller = scroller ?? g?.closest('.lower-body')
    if (!g || !head || !scroller) return { error: 'no group/scroller' }
    scroller.scrollTop += head.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    await new Promise((r) => setTimeout(r, 400))
    const box = scroller.getBoundingClientRect()
    const inside = (sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5 }
    return { open: g.open, heading: head.textContent.trim(), panel: [Math.round(box.top), Math.round(box.bottom)], ratio: inside('[data-testid="insp-clip-stretch-ratio"]'), pitch: inside('[data-testid="insp-clip-stretch-pitch"]'), quality: inside('[data-testid="insp-clip-stretch-quality"]'), apply: inside('[data-testid="insp-clip-stretch-apply"]'), remove: inside('[data-testid="insp-clip-stretch-reset"]'), summary: inside('[data-testid="insp-clip-stretch-summary"]'), removeLabel: document.querySelector('[data-testid="insp-clip-stretch-reset"]')?.textContent.trim() }`)
  out.visible = await reveal()
  out.inView = !!(out.visible.open && out.visible.ratio && out.visible.pitch && out.visible.quality && out.visible.apply && out.visible.remove && out.visible.summary)
  out.labelsOk = out.visible.heading === 'Stretch & pitch' && out.visible.removeLabel === 'Remove stretch'
  await app.shot(path.join(shotsDir, `daw-e9-stretch${size === '1366x768' ? '' : '-' + size}.png`))
  // M4: the 7 themes (same switch as the G2 check), then a keyboard-focus shot and a 1440x900 shot in this run
  const themes = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
  // Apply is disabled now (nothing changed since the render): its look per theme, against the enabled Remove stretch
  out.themes = []
  for (const t of themes) {
    await setTheme(t)
    const st = await app.ev(`const a = document.querySelector('[data-testid="insp-clip-stretch-apply"]'), b = document.querySelector('[data-testid="insp-clip-stretch-reset"]'); const ca = getComputedStyle(a), cb = getComputedStyle(b); return { applyDisabled: a.disabled, applyOpacity: ca.opacity, removeOpacity: cb.opacity, applyColor: ca.color, removeColor: cb.color }`)
    await app.shot(path.join(shotsDir, `daw-e9-stretch-${t.id}-1366x768.png`))
    out.themes.push({ theme: t.id, ...st })
  }
  await setTheme(themes[0])
  out.focus = await app.ev(`const i = document.querySelector('[data-testid="insp-clip-stretch-ratio"]'); i.focus({ focusVisible: true }); await new Promise((r) => setTimeout(r, 300)); const cs = getComputedStyle(i); return { focused: document.activeElement === i, visible: i.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth, shadow: cs.boxShadow }`)
  out.focusOk = !!(out.focus?.focused && (!/^none/.test(out.focus.outline) || (out.focus.shadow && out.focus.shadow !== 'none')))
  await app.shot(path.join(shotsDir, 'daw-e9-stretch-focus-mirage-1366x768.png'))
  await app.ev(`document.activeElement?.blur(); return true`)
  out.big = await shotAtSize(path.join(shotsDir, 'daw-e9-stretch-mirage-1440x900.png'), 1440, 900)
  out.bigOk = out.big?.viewport?.[0] === 1440 && out.big?.viewport?.[1] === 900
  // Two applies (2x, then 2.5x with the marker) = two undo steps back to the 2 s original.
  await selectClip()
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  await selectClip()
  out.lengthAfterUndo1 = await clipText()
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  await selectClip()
  out.lengthAfterUndo = await clipText()
  out.undoRestored = out.lengthAfterUndo1 === 'Length 4 s' && out.lengthAfterUndo === out.lengthBefore
  out.pass = out.lengthBefore === 'Length 2 s' && out.lengthAfter === 'Length 4 s' && /192000 samples/.test(out.summary ?? '') && out.warp.ok && out.searchOk &&out.undoRestored && out.inView && out.labelsOk && out.focusOk && out.bigOk && out.themes.length === 7 && out.themes.every((t) => t.applyDisabled)
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
