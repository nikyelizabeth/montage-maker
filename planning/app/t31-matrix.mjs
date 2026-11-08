// Fit matrix: window sizes x output orientations. Usage: node planning/app/t31-matrix.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
const page = targets.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (expr) => (await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('planning/app/shots', { recursive: true })

const sizes = [[1920, 1080], [2560, 1440], [1280, 720]]
const orients = [['Landscape', '16:9'], ['Vertical', 'vertical'], ['Square', '1:1'], ['Ultrawide', '5120x1440']]
const out = []
for (const [o, label] of orients) {
  await ev(`const b=[...document.querySelectorAll('[aria-label="Orientation"] button')].find(b=>b.textContent.trim()==='${o}'); b&&b.click(); return 1`)
  await sleep(300)
  for (const [w, h] of sizes) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    await sleep(700)
    const m = await ev(`
      const r=(e)=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,r:b.right,b:b.bottom}}
      const v=document.querySelector('.preview-view'), s=document.querySelector('.preview-stage'), t=document.querySelector('.transport')
      const vr=r(v), sr=r(s), tr=t&&r(t)
      return {res:document.querySelector('select[aria-label=Size]')?.value, win:[innerWidth,innerHeight], view:vr, stage:sr, transportBottom:tr&&tr.b,
        readout:document.querySelector('.zoom-readout')?.textContent, scrollbar:{x:v.scrollWidth>v.clientWidth+1,y:v.scrollHeight>v.clientHeight+1},
        inside: sr.x>=vr.x-1&&sr.y>=vr.y-1&&sr.r<=vr.r+1&&sr.b<=vr.b+1, viewInWin: vr.b<=innerHeight+1&&vr.r<=innerWidth+1, transportInWin: !tr||tr.b<=innerHeight+1}`)
    const f = `planning/app/shots/t31-fit-${label.replace(/[:]/g, 'x')}-${w}x${h}.png`
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(f, Buffer.from(shot.result.data, 'base64'))
    out.push({ label, w, h, res: m.res, readout: m.readout, inside: m.inside, viewInWin: m.viewInWin, transportInWin: m.transportInWin, scrollbar: m.scrollbar, stage: [m.stage.w, m.stage.h].map(Math.round), view: [m.view.w, m.view.h].map(Math.round), shot: f })
  }
}
await send('Emulation.clearDeviceMetricsOverride')
console.log(JSON.stringify(out, null, 1))
ws.close()
process.exit(0)
