// check: oneoff owner=ui7d-measure retire-after=never
// UI-7d: Inspector kinds + "no long scroll" measurement. After `npm run build`:  node planning/app/checks/ui7d-measure.mjs [WxH]
// The window starts maximised and Electron has no Browser.setWindowBounds, so the viewport is set with Emulation.setDeviceMetricsOverride
// on one persistent DevTools connection (the override ends when the connection closes).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const SIZES = process.argv[2] ? [process.argv[2].split('x').map(Number)] : [[1920, 1080], [1280, 720]]
const PORT = 9386

async function session() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
  const t = targets.find((x) => x.type === 'page' && x.url.startsWith('file:') && !/picker|#text-worker|#view|#popout/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) pending.get(m.id)(m)
  }
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  return {
    ev: async (body) => {
      const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
      return r.result?.result?.value
    },
    viewport: (w, h, dpr = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false }),
    shot: async (file) => {
      mkdirSync(path.dirname(file), { recursive: true })
      const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
      writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    },
    close: () => ws.close()
  }
}

let app
let S
try {
  app = await startFresh({ port: PORT })
  const file = await app.makeProject({
    name: 'ui7d',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 3,
    panels: [
      { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
      { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
    ]
  })
  // A second scene (the scene band, and so scene selection, exists only with 2+ scenes): copy scene 1 into the saved file.
  try {
    const p = JSON.parse(readFileSync(file, 'utf8'))
    const sc = p.arrangement.scenes[0]
    const two = JSON.parse(JSON.stringify(sc).replace(/"id":"([^"]+)"/g, '"id":"$1b"'))
    two.start = sc.duration
    p.arrangement.scenes.push(two)
    p.arrangement.duration = sc.duration * 2
    p.arrangement.mediaDuration = sc.duration * 2
    writeFileSync(file, JSON.stringify(p))
    console.log('second scene added to the project file')
  } catch (e) {
    console.log('could not add a second scene:', String(e))
  }
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Montage')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return 1`)
  S = await session()

  const kind = () => S.ev(`await new Promise((r) => setTimeout(r, 300)); return document.querySelector('.inspector')?.dataset.kind ?? null`)
  const press = (key, extra = {}) =>
    S.ev(`const t = document.querySelector('.timeline'); t.focus?.(); const o = { key: ${JSON.stringify(key)}, bubbles: true, ...${JSON.stringify(extra)} }; (document.activeElement ?? t).dispatchEvent(new KeyboardEvent('keydown', o)); await new Promise((r) => setTimeout(r, 500)); return 1`)
  const click = (x, y) =>
    S.ev(`const o = { clientX: ${x}, clientY: ${y}, bubbles: true, button: 0, pointerId: 1, isPrimary: true }; const el = document.elementFromPoint(${x}, ${y}); if (!el) return null; for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) { const E = t.startsWith('pointer') ? PointerEvent : MouseEvent; el.dispatchEvent(new E(t, o)) } await new Promise((r) => setTimeout(r, 600)); return el.className?.toString()`)
  const measure = () =>
    S.ev(`
const i = document.querySelector('.inspector'); const results = []
for (const t of [...i.querySelectorAll('[role=tab]')]) {
  t.click(); await new Promise((r) => setTimeout(r, 450))
  const b = i.querySelector('.inspector-body')
  const kids = [...b.children]; const top = b.getBoundingClientRect().top
  const content = kids.length ? Math.round(Math.max(...kids.map((c) => c.getBoundingClientRect().bottom)) - top + b.scrollTop) : 0
  results.push({ tab: t.textContent.trim(), content, clientH: b.clientHeight, sections: [...b.querySelectorAll('[data-section]')].map((s) => s.dataset.section) })
}
return { kind: i.dataset.kind, win: [innerWidth, innerHeight], results }`)
  const firstTab = async () => {
    // The kind's main tab: the first one after General.
    await S.ev(`document.querySelectorAll('.inspector-tabs [role=tab]')[1].click(); await new Promise((r) => setTimeout(r, 400)); return 1`)
  }

  for (const [w, h] of SIZES) {
    await S.viewport(w, h)
    await wait(1200)
    console.log('viewport', await S.ev(`return [innerWidth, innerHeight]`))
    const rows = {}
    rows.none = await measure()
    await firstTab()
    await S.shot(path.join(shotsDir, `162-ui7d-none-${w}.png`))
    // Part 3 (once): with a clip selected, every category tab: change one value in its sections, see the project change, undo, see it restored.
    const walkNow = async () => {
      const r0 = await S.ev(`const r = document.querySelector('canvas.preview-canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]`)
      await click(Math.round(r0[0] + r0[2] * 0.25), Math.round(r0[1] + r0[3] * 0.5))
      const tabNames = await S.ev(`return [...document.querySelectorAll('.inspector-tabs [role=tab]')].map((t) => t.textContent.trim())`)
      for (const name of tabNames) {
        if (name === 'General') continue
        const res = await S.ev(`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const snap = () => JSON.stringify(window.__mmPreview.project)
const tab = [...document.querySelectorAll('.inspector-tabs [role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(name)})
tab.click(); await sleep(500)
const body = () => document.querySelector('.inspector-body')
// Open every folded section and group of this tab.
for (const b of [...body().querySelectorAll('[data-section] [aria-expanded=false]')]) { b.click(); await sleep(120) }
for (const d of [...body().querySelectorAll('details.inspector-group:not([open])')]) { d.querySelector('summary').click(); await sleep(120) }
await sleep(300)
const before = snap()
const cands = [...body().querySelectorAll('select:not([disabled]), input[type=checkbox]:not([disabled]), input[type=number]:not([disabled]), input[type=range]:not([disabled])')]
const tried = []
let changed = null
const nativeSet = (el, v) => Object.getOwnPropertyDescriptor(el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, v)
for (const el of cands.slice(0, 14)) {
  const label = (el.getAttribute('aria-label') || el.title || el.closest('label')?.textContent || el.tagName).trim().slice(0, 50)
  try {
    if (el.tagName === 'SELECT') {
      const o = [...el.options].find((x) => !x.disabled && x.value !== el.value); if (!o) continue
      nativeSet(el, o.value); el.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (el.type === 'checkbox') el.click()
    else if (el.type === 'number') { const v = Number(el.value || el.placeholder || 0); el.focus(); nativeSet(el, String(v + 1)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) }
    else { const mid = String(Math.round((Number(el.min) + Number(el.max)) / 2)); nativeSet(el, el.value === mid ? String(Number(el.max)) : mid); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) }
  } catch (e) { tried.push(label + ': ' + e); continue }
  await sleep(450)
  tried.push(label)
  if (snap() !== before) { changed = label; break }
}
if (!changed) {
  // Sections whose controls are buttons (Text: add a text) change the project by a click.
  const add = [...body().querySelectorAll('button:not([disabled])')].find((b) => /^(Add|New|\\+)/.test(b.textContent.trim()) && !b.closest('.inspector-head'))
  if (add) { add.click(); await sleep(700); tried.push('button: ' + add.textContent.trim().slice(0, 40)); if (snap() !== before) changed = 'button: ' + add.textContent.trim().slice(0, 40) }
}
let undone = null
if (changed) {
  const u = [...document.querySelectorAll('button')].find((b) => /^Undo/i.test(b.getAttribute('aria-label') || b.title || ''))
  if (u) { u.click(); await sleep(600); undone = snap() === before } else undone = 'no undo button'
}
return { tab: ${JSON.stringify(name)}, candidates: cands.length, changed, undone, tried: tried.slice(0, 4) }`, 60000)
        log(`clip: ${name} tab, change one value and undo`, !!res.changed && res.undone === true, res)
      }
      await S.ev(`document.querySelector('.inspector-tabs [role=tab]').click(); return 1`)
      await press('Escape')
    }
    // A click on a panel in the Preview selects its clip and opens a card; the card's "Panel settings" picks the panel.
    const r = await S.ev(`const r = document.querySelector('canvas.preview-canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]`)
    await click(Math.round(r[0] + r[2] * 0.25), Math.round(r[1] + r[3] * 0.5))
    let k = await kind()
    log(`clip selection (${w}x${h})`, k === 'clip', k)
    if (k === 'clip') {
      rows.clip = await measure()
      await firstTab()
      await S.shot(path.join(shotsDir, `162-ui7d-clip-${w}.png`))
      await S.ev(`[...document.querySelectorAll('.inspector-tabs [role=tab]')].find((t) => t.textContent.trim() === 'Effects').click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
      await S.shot(path.join(shotsDir, `162-ui7d-clip-effects-${w}.png`))
    }
    const pb = await S.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.title?.startsWith('Settings of panel')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
    k = await kind()
    log(`panel selection (${w}x${h})`, pb && k === 'panel', { pb, k })
    if (k === 'panel') {
      rows.panel = await measure()
      await firstTab()
      await S.shot(path.join(shotsDir, `162-ui7d-panel-${w}.png`))
    }
    // A scene: click the scene band at the top of the timeline.
    const tl = await S.ev(`const r = document.querySelector('canvas.tl-canvas').parentElement.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]`)
    let sceneOk = false
    console.log('timeline box', tl)
    for (const dy of [10, 20, 28, 36, 44, 52, 60, 68, 76, 88]) {
      const hit = await click(Math.round(tl[0] + 400), Math.round(tl[1] + dy))
      k = await kind()
      console.log('scene try', dy, hit, k)
      if (k === 'scene') { sceneOk = true; break }
    }
    log(`scene selection (${w}x${h})`, sceneOk, k)
    if (sceneOk) {
      rows.scene = await measure()
      await firstTab()
      await S.shot(path.join(shotsDir, `162-ui7d-scene-${w}.png`))
    }
    console.log(JSON.stringify(rows))
    // The walk-through changes the open/closed sections, so it runs after the measurements, and only at the first size.
    if (w === SIZES[0][0]) {
      await walkNow()
      await S.ev(`document.querySelector('[aria-label="Reset the Inspector view"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return 1`)
    }
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  S?.close()
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
