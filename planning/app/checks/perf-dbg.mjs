// check: oneoff owner=perf-dbg retire-after=never
// Debug: does Ctrl+A then an arrow / Delete edit the heavy project through the keyboard?
import { startFresh } from './lib/fresh.mjs'
import { buildHeavy } from './lib/heavy.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const app = await startFresh({ port: 9375 })
try {
  const h = await buildHeavy(app, { scenes: 10 })
  await app.open(h.file)
  await sleep(3000)
  const ws = new WebSocket((await app.targets())[0].webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0; const pend = new Map()
  ws.onmessage = (m) => { const j = JSON.parse(m.data); pend.get(j.id)?.(j) }
  const cdp = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const press = async (k, code, vk, mod = 0, text) => { await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers: mod, ...(text ? { text } : {}) }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers: mod }) }
  const state = () => app.ev(`const u = [...document.querySelectorAll('button')].filter((b) => /^Undo/i.test(b.title || b.getAttribute('aria-label') || '')).map((b) => b.title || b.getAttribute('aria-label')); const sc = window.__mmPreview.project.arrangement.scenes; return { u, clips: sc.reduce((n, s) => n + s.panels.reduce((m, p) => m + p.clips.length, 0), 0), dur: sc[0].duration, active: document.activeElement?.className }`)
  console.log(await app.ev(`const bs = [...document.querySelectorAll('button')].filter((x) => /Preview|Layout and timing/.test(x.textContent)); const b = bs.find((x) => /Preview$/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 2000)); const s = document.querySelector('.tl-scroll'); return [bs.map((x) => x.textContent.trim()), s.getAttribute('aria-label')]`))
  console.log(JSON.stringify(await state()))
  await app.ev(`document.querySelector('.tl-scroll').focus(); return true`)
  await press('a', 'KeyA', 65, 2)
  await sleep(300)
  await press('ArrowRight', 'ArrowRight', 39)
  await sleep(500)
  console.log('after nudge', JSON.stringify(await state()))
  await press('Delete', 'Delete', 46)
  await sleep(800)
  console.log('after delete', JSON.stringify(await state()))
  await app.ev(`return 1`)
} catch (e) { console.log('ERR', String(e?.stack ?? e)) } finally { await app.stop(); process.exit(0) }
