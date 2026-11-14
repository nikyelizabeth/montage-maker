// check: oneoff owner=162-qf2-run retire-after=1.6.2
// QF2: Library toolbar at 1280x720 and 1920x1080. Run after `npm run build`: node planning/app/checks/162-qf2-run.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const port = 9378
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const out = (n) => path.join(shotsDir, `162-qf2-${n}.png`)
const res = {}
let app
try {
  app = await startFresh({ port })
  await app.ev(`
await window.api.library.create();
const tm = ${JSON.stringify(path.join(process.cwd(), 'planning', 'spikes', 'tm').replace(/\\/g, '/'))};
const img = (i) => tm + '/images/photo' + String(i).padStart(2, '0') + '.png', vid = (i) => tm + '/videos/clip' + String(i).padStart(2, '0') + '.mp4';
await window.api.library.import([1,2,3,4,5,6,7,8,9,10].map(img).concat([1,2,3].map(vid)), 'copy', null, false, 'keep');
await new Promise((r) => setTimeout(r, 3000)); return 1`, 90000)

  const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.startsWith('file:'))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const send = (method, params = {}) => new Promise((res2) => { const i = ++id; pending.set(i, res2); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (body) => (await send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
  const view = (w, h, dpr = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })
  const shot = async (name) => {
    await wait(700)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    mkdirSync(shotsDir, { recursive: true })
    writeFileSync(out(name), Buffer.from(s.result.data, 'base64'))
    return out(name)
  }
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  const probe = () => ev(`
const h = innerHeight, t = document.querySelector('.lib-toolbar')?.getBoundingClientRect();
const cards = [...document.querySelectorAll('.lib-card')].map((c) => c.getBoundingClientRect()).filter((r) => r.top >= 0 && r.bottom <= h);
const more = document.querySelector('.lib-toolbar-more'); const tg = document.querySelector('.lib-toolbar-toggle');
return { w: innerWidth, h, toolbarH: t && Math.round(t.height), toolbarBottom: t && Math.round(t.bottom), cardsFullyVisible: cards.length, moreShown: !!more && getComputedStyle(more).display !== 'none', toggleShown: !!tg && getComputedStyle(tg).display !== 'none' }`)

  await view(1280, 720)
  await wait(500)
  res.p720 = await probe()
  res.shot720 = await shot('1280x720')
  await ev(`${clickJs} const b = document.querySelector('.lib-toolbar-toggle'); if (b) clk(b); await new Promise((r) => setTimeout(r, 500)); return !!b`)
  res.p720open = await probe()
  res.shot720open = await shot('1280x720-view-open')
  await ev(`${clickJs} const b = document.querySelector('.lib-toolbar-toggle'); if (b) clk(b); return !!b`)
  await view(1920, 1080)
  await wait(500)
  res.p1080 = await probe()
  res.shot1080 = await shot('1920x1080')
  await view(1280, 720, 1.5)
  await wait(500)
  res.p720dpr = await probe()
  res.shot720dpr = await shot('1280x720-dpr1.5')
  ws.close()
} catch (e) {
  res.error = String(e.message ?? e)
} finally {
  await app?.stop?.().catch(() => {})
}
console.log(JSON.stringify(res, null, 1))
