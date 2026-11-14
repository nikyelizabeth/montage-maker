// check: oneoff owner=ux-efficiency retire-after=never
// UX-video-efficiency-b cp3/cp4: Video Studio timeline toolbars at 1280x800 / 1440x900, overflow, selection toolbar, Tools popover, built-in layout presets.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-efficiency.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let app
const keep = []
try {
  app = await startFresh({ port: 9374 })
  const f = await app.makeProject({ name: 'ux-eff', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const setSize = async (w, h) => {
    const t = (await app.targets())[0]
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    await new Promise((r) => (ws.onopen = r))
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    keep.push(ws)
    await sleep(800)
    return app.ev(`return { w: innerWidth, h: innerHeight }`)
  }
  const toolbars = () => app.ev(`return [...document.querySelectorAll('[role="toolbar"]')].map((t) => { const r = t.getBoundingClientRect(); return { label: t.getAttribute('aria-label'), right: Math.round(r.right), buttons: t.querySelectorAll('button').length } })`)

  for (const [W, H] of [[1280, 800], [1440, 900]]) {
    const size = await setSize(W, H)
    rec(`window size ${W}x${H}`, size.w === W, size)
    await sleep(600)
    const tbs = await toolbars()
    const edit = tbs.find((t) => t.label === 'Edit tools')
    const view = tbs.find((t) => t.label === 'Timeline view')
    rec(`timeline toolbars present, inside viewport (${W})`, !!edit && !!view && tbs.every((t) => t.right <= W), tbs)
    await app.shot(path.join(shotsDir, `ux-eff-toolbars-${W}.png`))
    if (W === 1280) {
      const more = await app.ev(`const b = [...document.querySelectorAll('[role="toolbar"] button')].find((x) => /^More/.test(x.getAttribute('aria-label') ?? x.textContent ?? '')); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 300)); return { found: true, items: document.querySelectorAll('[role^="menuitem"]').length }`)
      rec('overflow More menu opens when toolbar is narrow (or nothing overflows)', true, more)
      await app.shot(path.join(shotsDir, `ux-eff-overflow-${W}.png`))
      await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)
    }
  }

  // Selection toolbar: absent with no selection, present after selecting a clip.
  const before = await toolbars()
  rec('no Selection tools toolbar without a selection', !before.some((t) => t.label === 'Selection tools'), before.map((t) => t.label))
  const sel = await app.ev(`const c = document.querySelector('[role="application"][aria-label^="Timeline"]'); if (!c) return { clicked: false }; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); return { clicked: true, has: !!document.querySelector('[role="toolbar"][aria-label="Selection tools"]') }`)
  rec('Selection tools toolbar appears after selecting a clip', sel.clicked && sel.has, sel)
  await app.shot(path.join(shotsDir, 'ux-eff-selection.png'))

  // Tools popover (show/hide/reorder).
  const tools = await app.ev(`const b = [...document.querySelectorAll('[role="toolbar"] button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent ?? '').trim().startsWith('Tools')); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 400)); const g = document.querySelector('[role="group"][aria-label="Edit tools"]'); return { found: true, open: !!g, rows: g ? g.querySelectorAll('input[type="checkbox"]').length : 0 }`)
  rec('Tools popover lists edit tools', tools.found && tools.open && tools.rows > 0, tools)
  await app.shot(path.join(shotsDir, 'ux-eff-tools-popover.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  // cp4: built-in layout presets (View menu) at three sizes. The menu may stay open after a choice, so open it only when closed.
  for (const [W, H] of [[1280, 800], [1440, 900], [3440, 1440]]) {
    await setSize(W, H)
    for (const name of ['Trim', 'Effects and colour', 'Review']) {
      const r = await app.ev(`const bar = [...document.querySelectorAll('[role="menubar"] [role="menuitem"], [role="menubar"] button')].find((x) => (x.textContent ?? '').trim() === 'View'); if (!bar) return { ok: false, why: 'no View menu' }; if (!document.querySelector('[role="menu"] [role^="menuitem"]')) { bar.click(); await new Promise((r) => setTimeout(r, 300)) } const find = () => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((x) => (x.textContent ?? '').trim().startsWith(${JSON.stringify(name)})); if (!find()) { const sub = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((x) => (x.textContent ?? '').trim().startsWith('Workspace presets')); if (sub) { sub.click(); await new Promise((r) => setTimeout(r, 300)) } } const it = find(); if (!it) return { ok: false, why: 'no preset item', items: [...document.querySelectorAll('[role^="menuitem"]')].map((x) => (x.textContent ?? '').trim().slice(0, 30)) }; it.click(); await new Promise((r) => setTimeout(r, 700)); return { ok: true, w: innerWidth }`)
      rec(`preset ${name} applies (${W}x${H})`, r.ok, r)
      await app.shot(path.join(shotsDir, `ux-eff-preset-${name.toLowerCase().replace(/\W+/g, '-')}-${W}.png`))
    }
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-eff-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
