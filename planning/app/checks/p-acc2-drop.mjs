// check: oneoff owner=p-acc2-drop retire-after=never
// Usage: node planning/app/checks/p-acc2-drop.mjs <port> <css selector> <file> [<file>...]
// Drops real files on an element with CDP drag events (the page sees File objects with real paths).
import { resolve } from 'node:path'
const [port, selector, ...files] = process.argv.slice(2)
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
const doc = await send('DOM.getDocument', { depth: 0 })
const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector })
if (!q.result?.nodeId) { console.log('no such element', selector); process.exit(1) }
const box = await send('DOM.getBoxModel', { nodeId: q.result.nodeId })
const c = box.result.model.content
const x = (c[0] + c[2]) / 2, y = (c[1] + c[5]) / 2
const data = { items: [], files: files.map((f) => resolve(f)), dragOperationsMask: 1 }
for (const type of ['dragEnter', 'dragOver', 'drop']) {
  const r = await send('Input.dispatchDragEvent', { type, x, y, data })
  if (r.error) console.log(type, JSON.stringify(r.error))
  await new Promise((r2) => setTimeout(r2, 300))
}
console.log('dropped', files.length, 'files at', Math.round(x), Math.round(y))
ws.close()
process.exit(0)
