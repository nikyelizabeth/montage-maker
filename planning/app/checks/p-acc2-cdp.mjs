// check: oneoff owner=p-acc2-cdp retire-after=never
// Usage: node planning/app/checks/p-acc2-cdp.mjs <port> <url-substring or -> <file.js> [out.png]
// Runs an async function body (file) in a page target of the process on <port> (works in the script-free picker too),
// prints the JSON result, optionally saves a screenshot afterwards. "-" picks the first page.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const [port, sub, file, out] = process.argv.slice(2)
const targets = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page')
const page = sub === '-' ? targets[0] : targets.find((t) => t.url.includes(sub))
if (!page) { console.log('no page', sub, JSON.stringify(targets.map((t) => t.url.slice(0, 80)))); process.exit(1) }
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
if (file !== '-') {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${readFileSync(file, 'utf8')}})()`, awaitPromise: true, returnByValue: true })
  console.log(JSON.stringify(r.result?.result?.value ?? r.result ?? r, null, 1))
}
if (out) {
  mkdirSync(dirname(out), { recursive: true })
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('saved', out)
}
ws.close()
process.exit(0)
