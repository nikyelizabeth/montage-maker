// check: oneoff owner=162-qa3e-seek retire-after=1.6.2
// QA3e: audio Seek slider with real mouse input (CDP Input.dispatchMouseEvent). node planning/app/checks/162-qa3e-seek.mjs
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const mp3 = path.join(tmpdir(), 'mm-f6c', 'sine10.mp3')
let app
try {
  app = await startFresh({ port: 9394 })
  await app.makeLibrary([mp3])
  await app.open(path.join(process.cwd(), 'planning', 'spikes', 'tm', 'f1-long.montage.json'))
  const clk = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
  await app.ev(`${clk} const b = [...document.querySelectorAll('button')].find((x) => x.closest('.view-tabs') && x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); const c = document.querySelector('.lib-card'); c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(1500); const p = [...document.querySelectorAll('.player button')].find((x) => x.getAttribute('aria-label') === 'Pause'); if (p) clk(p); await sleep(300); return 1`)
  const rect = await app.ev(`const r = document.querySelector('.player [aria-label="Seek"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }`)
  const t = (await app.targets()).find((x) => !/player|picker/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m) }
  const send = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const x = rect.x + rect.w * 0.8, y = rect.y + rect.h / 2
  for (const [type, extra] of [['mouseMoved', {}], ['mousePressed', { button: 'left', clickCount: 1 }], ['mouseReleased', { button: 'left', clickCount: 1 }]]) await send('Input.dispatchMouseEvent', { type, x, y, ...extra })
  await wait(700)
  ws.close()
  console.log('rect', JSON.stringify(rect), 'after click at 80%:', JSON.stringify(await app.ev(`const a = document.querySelector('.player audio'); return { t: a.currentTime, paused: a.paused, slider: document.querySelector('.player [aria-label="Seek"]').value }`)))
} catch (e) { console.log('FAIL', String(e.stack ?? e).slice(0, 500)) } finally { if (app) await app.stop() }
