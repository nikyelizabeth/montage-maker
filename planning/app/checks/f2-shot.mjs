// check: oneoff owner=f2-shot retire-after=never
// Screenshot variant of ../cdp.mjs: node planning/app/checks/f2-shot.mjs <out.png> [check.js]
// Forces a repaint (focus emulation, fromSurface:false) in case the window is occluded and serves a stale frame.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const [out, script] = process.argv.slice(2)
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
const pages = targets.filter((t) => t.type === 'page')
console.log(targets.map((p) => `${p.type} | ${p.title} | ${p.url.slice(-60)}`))
const page = targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
await send('Emulation.setFocusEmulationEnabled', { enabled: true })
if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
if (script) {
  const r = await send('Runtime.evaluate', { expression: `(async () => {\n${readFileSync(script, 'utf8')}\n})()`, awaitPromise: true, returnByValue: true })
  console.log('result:', JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description, null, 1))
}
await new Promise((res) => setTimeout(res, 800))
mkdirSync(dirname(out), { recursive: true })
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: false })
writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
console.log('saved', out)
ws.close()
process.exit(0)
