// Usage: node planning/app/cdp.mjs <check.js|-> <out.png|-> [WIDTHxHEIGHT]
// The optional third argument sets the window's viewport size (Emulation.setDeviceMetricsOverride) before the check runs, e.g. 1920x1080.
// Runs a check script (an async function body; `return` a JSON-able result) in the test instance's
// main window, prints the result, then saves a screenshot. Port 9333 on 127.0.0.1 only (start.ps1).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const [script, out, size, portArg] = process.argv.slice(2)
// Optional 4th argument: DevTools port (for `start.ps1 -Profiles` instances; see checks/ports.mjs). Use "-" for size to skip resizing.
const targets = await (await fetch(`http://127.0.0.1:${portArg ?? process.env.MM_CDP_PORT ?? 9333}/json`)).json()
const page = targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? targets.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
if (!page) { console.error('No app window on port 9333 (run planning/app/start.ps1)'); process.exit(1) }
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })

/** Prefer CDP focus emulation over Page.bringToFront so background test windows do not steal the owner's OS focus. */
const quiet = (process.env.MM_TEST_WINDOW_MODE ?? 'background') !== 'foreground'
async function prepareFocus() {
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (!quiet) await send('Page.bringToFront')
}

if (size && /^\d+x\d+$/.test(size)) {
  const [w, h] = size.split('x').map(Number)
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
  await new Promise((res) => setTimeout(res, 500))
}
let failed = false
if (script && script !== '-') {
  await prepareFocus()
  const body = readFileSync(script, 'utf8')
  const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
  const ex = r.result?.exceptionDetails
  if (ex) { failed = true; console.log('ERROR:', ex.exception?.description ?? ex.text) }
  else console.log('result:', JSON.stringify(r.result?.result?.value, null, 1))
  await new Promise((res) => setTimeout(res, 600))
}
if (out && out !== '-') {
  mkdirSync(dirname(out), { recursive: true })
  await prepareFocus()
  await new Promise((res) => setTimeout(res, 300))
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('saved', out)
}
ws.close()
process.exit(failed ? 1 : 0)
