// check: oneoff owner=tl-detached retire-after=never
// Usage: MM_CDP_PORT=9333 node planning/app/checks/tl-detached.mjs <out-prefix> [w,h,dpr ...]
// Measures the popped-out Timeline window (target url contains "view") at several sizes / device pixel
// ratios with CDP Emulation, saves a real screenshot of each and prints the canvas/scroller numbers
// and the paint counter (canvas.dataset.paints) before and after each change, so "faint rows" become numbers.
// Pop the Timeline out first (e.g. planning/app/checks/d34-pop.js through cdp.mjs). Example:
//   node planning/app/checks/tl-detached.mjs planning/app/shots/t29-1-det 900,500,1 1400,800,1.5 1400,800,2
import { writeFileSync } from 'node:fs'

const [prefix = 'planning/app/shots/t29-1-det', ...specs] = process.argv.slice(2)
const sizes = (specs.length ? specs : ['900,500,1', '1400,800,1', '1400,800,1.5', '1400,800,2']).map((s) => s.split(',').map(Number))
const port = process.env.MM_CDP_PORT ?? 9333
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const t = targets.find((x) => x.type === 'page' && /[?&#/]view|view\.html|panel=timeline/i.test(x.url) && !/index\.html$/.test(x.url)) ?? targets.find((x) => x.type === 'page' && x.url.includes('view'))
if (!t) {
  console.log('no pop-out target found; targets:', targets.map((x) => x.url))
  process.exit(1)
}
const ws = new WebSocket(t.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let nextId = 1
const pending = new Map()
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) pending.get(m.id)(m)
}
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++
    const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 15000)
    pending.set(id, (m) => {
      clearTimeout(timer)
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)
    })
    ws.send(JSON.stringify({ id, method, params }))
  })
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value
const dump = `(() => {
  const c = document.querySelector('.tl-canvas'), s = document.querySelector('.tl-scroll')
  if (!c || !s) return { error: 'no timeline in this window' }
  return { dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvas: [c.width, c.height], canvasCss: [c.style.width, c.style.height],
    scroller: [s.clientWidth, s.clientHeight], paints: Number(c.dataset.paints) || 0 }
})()`

const results = []
for (const [w, h, dpr] of sizes) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false })
  const before = await evalJs(dump)
  await new Promise((r) => setTimeout(r, 400))
  const after = await evalJs(dump)
  const ok = !after.error && after.canvas[0] === Math.round(after.scroller[0] * dpr) && after.canvas[1] === Math.round(after.scroller[1] * dpr) && after.paints > (before.paints ?? 0)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  const file = `${prefix}-${w}x${h}-dpr${dpr}.png`
  writeFileSync(file, Buffer.from(shot.data, 'base64'))
  results.push({ size: `${w}x${h}@${dpr}`, before, after, repainted_and_sized: ok, shot: file })
}
await send('Emulation.clearDeviceMetricsOverride')
console.log(JSON.stringify(results, null, 1))
process.exit(0)
