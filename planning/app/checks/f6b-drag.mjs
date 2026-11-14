// check: oneoff owner=f6b-drag retire-after=never
// F6b: why did dragging a background area corner change nothing? Run: node planning/app/checks/f6b-drag.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
let app, emu
async function pageWs() {
  const targets = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const t = targets.find((x) => x.type === 'page' && x.url.startsWith('file:') && !/#text-worker|picker|#view|#popout/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; const h = (e) => { const m = JSON.parse(e.data); if (m.id === i) { ws.removeEventListener('message', h); res(m) } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method, params })) })
  return { ws, send }
}
const area = () => app.ev(`const v = window.__mmPreview.project.render.effects?.background?.value; return v ? [v, ...(v.layers ?? [])].map((l) => l.area ?? null) : []`)
try {
  app = await startFresh({ port: 9375 })
  const f = await app.makeProject({ name: 'f6b-drag', background: '#202020', sceneLength: 3, panels: [{ rect: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 }, media: 'images/photo02.png' }] })
  await app.open(f)
  emu = await pageWs()
  await emu.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  await wait(1000)
  await app.ev(`const r = await window.__mmOps.apply({ v: 1, label: 'x', ops: [{ id: 'a', op: 'background.addLayer', args: { scope: 'project', color: '#cc0000' } }, { id: 'b', op: 'background.split', args: { scope: 'project', preset: 'cols2', index: 0 } }] }, 'user'); await new Promise((r) => setTimeout(r, 900)); return 1`)
  const geo = await app.ev(`const r = document.querySelector('.tl-canvas').getBoundingClientRect(); return { y: r.y }`)
  const m = await pageWs()
  const click = async (x, y) => { for (const [type, bt] of [['mouseMoved', 'none'], ['mousePressed', 'left'], ['mouseReleased', 'left']]) { await m.send('Input.dispatchMouseEvent', { type, x, y, button: bt, buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await wait(60) } }
  let c = null
  for (let k = 0; k < 4 && !c; k++) {
    await click(50, geo.y + 43 + 18 * k); await wait(500)
    c = await app.ev(`document.querySelector('.preview-canvas')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); const q = document.querySelector('.bg-area-corner.se'); const r = q?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, top: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.className ?? null } : null`)
  }
  console.log('corner', JSON.stringify(c), 'areas before', JSON.stringify(await area()))
  if (c) {
    for (const [type, x, y, bt] of [['mouseMoved', c.x, c.y, 'none'], ['mousePressed', c.x, c.y, 'left'], ['mouseMoved', c.x - 30, c.y, 'left'], ['mouseMoved', c.x - 80, c.y, 'left']]) { await m.send('Input.dispatchMouseEvent', { type, x, y, button: bt, buttons: type === 'mousePressed' || bt === 'left' ? 1 : 0, clickCount: 1 }); await wait(80) }
    console.log('mid-drag', JSON.stringify(await app.ev(`return { grip: document.querySelector('.bg-area-grip')?.textContent ?? null }`)), JSON.stringify(await area()))
    await app.shot(path.join(shotsDir, 'f6b-drag-mid.png'))
    await m.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x - 80, y: c.y, button: 'left', buttons: 0, clickCount: 1 })
    await wait(600)
    console.log('areas after', JSON.stringify(await area()))
  }
} catch (e) { console.log(String(e?.stack ?? e)) } finally { await app?.stop(); process.exit(0) }
