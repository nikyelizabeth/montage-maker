// check: oneoff owner=LIVE-scenes-sources-ui retire-after=never
// LIVE-scenes-sources-ui cp2: the Live workspace (MM_TEST_GALLERY=live, dark behind MM_FLAG_LIVE_STUDIO) in every theme at 1366x768,
// plus a keyboard walk (Tab order, focus ring). Real app, isolated data. No camera/mic is used: only the scene editor is shown.
// Shots: planning/app/shots/live-studio-<theme>-1366x768.png (READ them). Run: node planning/app/checks/live-studio-ui.mjs  (after `npm run build`)
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const click = (app, sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((x) => setTimeout(x, 150)); return true`)

// Real Tab key presses through DevTools (same approach as asio2b-audio-settings.mjs).
async function tabber(app) {
  const ts = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? ts.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  return {
    tab: async () => {
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
      await wait(120)
    },
    close: () => ws.close()
  }
}

const app = await startFresh({ port: 9541, env: { MM_FLAG_LIVE_STUDIO: '1', MM_TEST_HOOKS: '1', MM_TEST_GALLERY: 'live', MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  let ok = false
  for (const end = Date.now() + 15000; Date.now() < end && !ok;) { ok = await app.ev(`return !!document.querySelector('[data-testid="live-workspace"]')`).catch(() => false); if (!ok) await wait(300) }
  check('live workspace renders behind the flag', ok)
  check('add scene', await click(app, '[data-testid="live-add-scene"]'))
  // A new scene is "Single" (one source): choose Side by side first, as a person would.
  await app.ev(`const b = [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent === 'Side by side'); b?.click(); await new Promise((x) => setTimeout(x, 200)); return !!b`)
  for (const k of ['camera', 'display']) {
    await app.ev(`const s = document.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(k)}); s.dispatchEvent(new Event('change', { bubbles: true })); return true`)
    await click(app, '[data-testid="live-add-source"]')
  }
  let addBtns = 0
  for (let i = 0; i < 2; i++) addBtns += await app.ev(`const b = [...document.querySelectorAll('[data-testid^="live-source-"] button')].find((x) => x.textContent === 'Add to scene'); if (!b) return 0; b.click(); await new Promise((x) => setTimeout(x, 250)); return 1`)
  check('two sources added to the scene', addBtns === 2, addBtns)
  await app.ev(`await new Promise((x) => setTimeout(x, 200)); const b = [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent === 'Side by side'); b?.click(); await new Promise((x) => setTimeout(x, 200)); return !!b`)
  const boxes = await app.ev(`return document.querySelector('[data-testid="live-preview"]').children.length`)
  check('side-by-side preview shows two boxes', boxes === 2, boxes)
  for (const t of THEMES) {
    await look(app, t)
    const m = await app.ev(`const r = document.querySelector('[data-testid="live-workspace"]').getBoundingClientRect(); return { right: Math.round(r.right), bottom: Math.round(r.bottom), iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth }`)
    check(`fits 1366x768 in ${t.id}`, m.right <= m.iw + 1 && m.sw <= m.iw + 1, m)
    await app.shot(path.join(shotsDir, `live-studio-${t.id}-1366x768.png`))
  }
  // Keyboard walk: Tab through the first controls; every stop must show a focus ring.
  const stops = []
  const kb = await tabber(app)
  for (let i = 0; i < 14; i++) {
    await kb.tab()
    stops.push(await app.ev(`const a = document.activeElement; if (!a || a === document.body) return null; const cs = getComputedStyle(a); return { label: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 30), ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none') }`))
  }
  kb.close()
  check('keyboard walk reaches controls', stops.filter(Boolean).length >= 8, stops.filter(Boolean).length)
  check('every focus stop shows a ring', stops.filter(Boolean).every((s) => s.ring), stops.filter((s) => s && !s.ring))
  writeFileSync(path.join(shotsDir, 'live-studio-ui-results.json'), JSON.stringify({ results, stops }, null, 2))
} finally {
  await app.stop()
}
process.exit(results.every((r) => r.pass) ? 0 : 1)
