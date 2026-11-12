// Usage: MM_CDP_PORT=9333 node planning/app/shot-target.mjs <url-substring> <out.png>  — screenshot any page target (pop-outs).
// Uses Emulation.setFocusEmulationEnabled (not Page.bringToFront) unless MM_TEST_WINDOW_MODE=foreground.
import { writeFileSync } from 'node:fs'
const [sub, out] = process.argv.slice(2)
const t = (await (await fetch(`http://127.0.0.1:${process.env.MM_CDP_PORT ?? 9333}/json`)).json()).find((x) => x.url.includes(sub))
if (!t) { console.error('No page matching', sub); process.exit(1) }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
const quiet = (process.env.MM_TEST_WINDOW_MODE ?? 'background') !== 'foreground'
await send('Page.enable')
await send('Emulation.setFocusEmulationEnabled', { enabled: true })
if (!quiet) await send('Page.bringToFront')
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
console.log('saved', out)
ws.close()
process.exit(0)
