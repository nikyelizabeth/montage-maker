// check: oneoff owner=t33a-drop retire-after=never
// Usage: node planning/app/checks/t33a-drop.mjs <x> <y> <path> [path...]
// Drops OS files (real paths) at window coordinates x,y via CDP Input.dispatchDragEvent.
const [x, y, ...files] = process.argv.slice(2)
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
const page = targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
const data = { items: [], files, dragOperationsMask: 1 }
for (const type of ['dragEnter', 'dragOver', 'drop']) {
  const r = await send('Input.dispatchDragEvent', { type, x: Number(x), y: Number(y), data })
  console.log(type, JSON.stringify(r.error ?? 'ok'))
  await new Promise((res) => setTimeout(res, 150))
}
ws.close()
process.exit(0)
