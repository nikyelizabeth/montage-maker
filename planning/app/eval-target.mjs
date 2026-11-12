// Usage: MM_CDP_PORT=9333 node planning/app/eval-target.mjs <url-substring> <file.js>  — run an async function body in any page target.
// Enables Emulation.setFocusEmulationEnabled so document.hasFocus() works without OS focus (background test mode).
import { readFileSync } from 'node:fs'
const [sub, file] = process.argv.slice(2)
const t = (await (await fetch(`http://127.0.0.1:${process.env.MM_CDP_PORT ?? 9333}/json`)).json()).find((x) => (sub.startsWith('$') ? x.url.endsWith(sub.slice(1)) : x.url.includes(sub)))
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
const r = await send('Runtime.evaluate', { expression: `(async()=>{${readFileSync(file, 'utf8')}})()`, awaitPromise: true, returnByValue: true })
console.log(JSON.stringify(r.result?.result?.value ?? r.result, null, 1))
ws.close()
process.exit(r.result?.exceptionDetails ? 1 : 0)
