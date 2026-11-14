// check: oneoff owner=p-acc-click retire-after=never
// Usage: node planning/app/checks/p-acc-click.mjs <port> <css selector> [out.png]
// Clicks the centre of an element in a script-free page (the picker) with real mouse events, then optionally saves a screenshot.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const [port, selector, out] = process.argv.slice(2)
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const page = targets.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
const doc = await send('DOM.getDocument', { depth: 0 })
const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector })
if (!q.result?.nodeId) { console.log('no such element', selector); process.exit(1) }
const box = await send('DOM.getBoxModel', { nodeId: q.result.nodeId })
const c = box.result.model.content
const x = (c[0] + c[2]) / 2, y = (c[1] + c[5]) / 2
for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
await new Promise((r) => setTimeout(r, 800))
console.log('clicked', selector, Math.round(x), Math.round(y))
if (out) {
  mkdirSync(dirname(out), { recursive: true })
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('saved', out)
}
ws.close()
process.exit(0)
