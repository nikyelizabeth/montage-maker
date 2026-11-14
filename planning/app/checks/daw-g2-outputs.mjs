// check: oneoff owner=daw-g2-outputs retire-after=never
// DAW-G2 cp4 in-app check (isolated test instance, startFresh = temp MM_DATA): the test-only Mirage Stub MultiOut VST3
// (3 stereo buses Main/Kick/Snare) is scanned from a user folder (Trusted), chosen as the INSTRUMENT of the MIDI track
// "Lead"; while it plays, the plugin dialog shows an "Outputs" section (Output 1 = this track, Output 2/3 checkboxes).
// Ticking Output 2 adds the linked mixer channel "Lead Output 2"; Edit > Undo removes it again. Shots in all 7 themes.
// Needs: npm run build, npm run build:native. Run: hw.ps1 check planning/app/checks/daw-g2-outputs.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_multi_artefacts', 'Release', 'VST3', 'MirageStubMultiOut.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 G2')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubMultiOut.vst3'), { recursive: true })

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9437, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const STRIP = `[...document.querySelectorAll('[data-testid="mixer-strip"]')].find((s) => /Lead/.test(s.textContent) && !/Output/.test(s.textContent))`
const STRIPS = `return [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim().slice(0, 40))`
const LINKED = `return [...document.querySelectorAll('[data-testid="mixer-strip"]')].some((s) => /Lead Output 2/.test(s.textContent))`
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`)
const openPlugins = () => app.ev(`const s = ${STRIP}; s?.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return !!s`)
// a shot at another viewport size in ONE DevTools session (the metrics override ends with the session)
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
  const file = await app.makeProject({ name: 'g2-outputs', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'instrument', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840 * 4, events: [],
      notes: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: 'n' + i, tick: i * 1920, duration: 1800, channel: 0, pitch: 60 + i, velocity: 96 })) }] },
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('MIDI track "Lead" strip in the mixer', await poll(`return !!${STRIP}`, 30))

  // 1. scan the folder (Trusted after the sandboxed refusal of a user folder, as in E3b)
  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  const ROW = `const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Multi ?Out/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`
  const found0 = await poll(ROW, 60)
  if (!found0) {
    const offer = await poll(`return document.querySelector('[data-testid="plugin-scan-trusted"]')?.getAttribute('aria-label') ?? null`, 150)
    check('Scan as Trusted offered for the multi-output stub', /MirageStubMultiOut/.test(offer ?? ''), offer)
    await app.ev(`document.querySelector('[data-testid="plugin-scan-trusted"]').click();return true`)
    await poll(`return [...document.querySelectorAll('[role="dialog"]')].some((x) => /Scan as Trusted\\?/.test(x.textContent))`, 50)
    await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Scan as Trusted').click();return true`)
  }
  const found = found0 ?? await poll(ROW, 150)
  check('scan lists the multi-output stub as Found (type Instrument)', !!found && /Instrument/.test(found), found)
  await closeDialog(); await wait(400)

  // 2. Lead strip -> Plugins on Lead -> Instrument = the stub, then play so the host runs and reports its buses
  await openPlugins()
  check('strip chips open "Plugins on Lead"', await poll(`return /Plugins on Lead/.test(document.querySelector('[data-testid="plugin-slots"]')?.getAttribute('aria-label') ?? '')`, 30))
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-instrument"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Multi ?Out/i.test(o.t))
  check('Instrument picker lists the multi-output stub', !!pick, opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-instrument"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const ready = await poll(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100)
  check('instrument slot ready while playing', !!ready)

  // 3. Outputs section: Output 1 fixed on the track, Output 2 and 3 offered
  const outs = await poll(`const d = document.querySelector('[data-testid="instrument-outputs"]'); if (!d) return null; return { text: d.innerText.replace(/\\s+/g, ' ').trim(), boxes: [...d.querySelectorAll('input[type="checkbox"]')].map((i) => ({ id: i.dataset.testid, on: i.checked, off: i.disabled || i.getAttribute('aria-disabled') === 'true' })) }`, 60)
  check('Outputs section: Output 1 (this track) fixed, Output 2 and 3 offered', !!outs && /Output 1 \(this track\)/.test(outs.text) && outs.boxes.length === 3 && outs.boxes[0].on && outs.boxes[0].off && !outs.boxes[1].on && !outs.boxes[2].on, outs)

  // 4. tick Output 2 -> linked channel "Lead Output 2" in the mixer, named in the hint
  await app.ev(`document.querySelector('[data-testid="instrument-output-1"]').click(); return true`)
  check('ticking Output 2 adds the mixer channel "Lead Output 2"', await poll(LINKED, 40), await app.ev(STRIPS))
  const hint = await poll(`const t = document.querySelector('[data-testid="instrument-outputs"]')?.innerText ?? ''; return /Mixer channel: Lead Output 2/.test(t) ? t.replace(/\\s+/g, ' ') : null`, 30)
  check('Output 2 shows "Mixer channel: Lead Output 2"', !!hint, hint)
  const back = await poll(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100)
  check('instrument restarts once and is ready again with the output on', !!back)
  await wait(600)
  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `daw-g2-outputs-${t.id}-${size}.png`))
  }
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
  await setTheme(THEMES[0])

  // FIX-DAW-G2-review #1: "Show in mixer" selects the linked strip and scrolls the mixer so it is in view (nothing else opens)
  const locked = await app.ev(`const i = document.querySelector('[data-testid="instrument-output-0"]'); i.click(); return { checked: i.checked, aria: i.getAttribute('aria-disabled'), native: i.disabled }`)
  check('Output 1 stays ticked and fixed (locked, click ignored)', locked?.checked === true && locked?.aria === 'true' && locked?.native === false, locked)
  // #2: the instrument name has the header row to itself (latency moved to the stats line)
  const head = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); const n = s?.querySelector('.mu-plugslot-name'); return n ? { text: n.textContent, cut: n.scrollWidth > n.clientWidth, latInHead: !!s.querySelector('.mu-plugslot-head [data-testid="plugin-slot-latency"]'), buttons: [...s.querySelectorAll('.mu-plugslot-head button')].map((b) => b.textContent.trim()) } : null`)
  check('slot header shows the full instrument name next to the badge (not cut), latency not in the header', !!head && /MirageStubMultiOut/.test(head.text) && !head.cut && !head.latInHead && head.buttons.includes('Remove'), head)
  const showBtn = await app.ev(`const b = document.querySelector('[data-testid="instrument-output-show-1"]'); return b ? { text: b.textContent.trim(), tag: b.tagName, tab: b.tabIndex } : null`)
  check('"Show in mixer" link next to the Output 2 hint (a keyboard-reachable button)', showBtn?.text === 'Show in mixer' && showBtn?.tag === 'BUTTON' && showBtn?.tab >= 0, showBtn)
  const panelsBefore = await app.ev(`return document.querySelectorAll('[role="dialog"]').length`)
  await app.ev(`document.querySelector('[data-testid="instrument-output-show-1"]').click(); return true`)
  await wait(600)
  const inView = await app.ev(`const s = [...document.querySelectorAll('[data-testid="mixer-strip"]')].find((x) => /Lead Output 2/.test(x.getAttribute('aria-label') ?? '')); const v = document.querySelector('[data-testid="mixer-strips"]'); if (!s || !v) return { found: !!s, view: !!v }; const a = s.getBoundingClientRect(), b = v.getBoundingClientRect(); return { ok: a.left >= b.left - 2 && a.right <= b.right + 2 && a.right <= innerWidth && s.dataset.selected === 'true', strip: [Math.round(a.left), Math.round(a.right)], view: [Math.round(b.left), Math.round(b.right)], selected: s.dataset.selected, id: s.dataset.trackId ?? null }`)
  check('Show in mixer: "Lead Output 2" strip is selected and inside the mixer viewport', inView?.ok === true, inView)
  check('Show in mixer opens no other panel or dialog', (await app.ev(`return document.querySelectorAll('[role="dialog"]').length`)) === panelsBefore)
  await closeDialog(); await wait(400)
  for (const t of THEMES) {
    await setTheme(t)
    await app.shot(path.join(shotsDir, `daw-g2-outputs-mixer-${t.id}-${size}.png`))
  }
  await setTheme(THEMES[0])

  // focus: keyboard-style focus on the Output 2 box shows the focus ring; then a 1440x900 shot of the dialog
  await openPlugins()
  await poll(`return !!document.querySelector('[data-testid="instrument-output-1"]')`, 30)
  const focus = await app.ev(`const i = document.querySelector('[data-testid="instrument-output-1"]'); i.focus({ focusVisible: true }); await new Promise((r) => setTimeout(r, 300)); const cs = getComputedStyle(i); return { focused: document.activeElement === i, visible: i.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth }`)
  check('Output 2 checkbox takes keyboard focus with a visible focus ring', focus?.focused && focus?.visible && !/^none/.test(focus?.outline ?? 'none'), focus)
  await app.shot(path.join(shotsDir, `daw-g2-outputs-focus-mirage-${size}.png`))
  const big = await shotAtSize(path.join(shotsDir, 'daw-g2-outputs-mirage-1440x900.png'), 1440, 900)
  check('1440x900 shot taken at a 1440x900 viewport', big?.viewport?.[0] === 1440 && big?.viewport?.[1] === 900, big)

  // 5. Undo removes the linked channel again (one step)
  await closeDialog(); await wait(300)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('Edit > Undo', (await menu('Edit', 'Undo')) === 'clicked')
  check('Undo removes "Lead Output 2" (one step)', await poll(`return ![...document.querySelectorAll('[data-testid="mixer-strip"]')].some((s) => /Lead Output 2/.test(s.textContent))`, 40), await app.ev(STRIPS))
  check('Lead track itself is still there', await poll(`return !!${STRIP}`, 10))
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-g2-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-g2-outputs: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
