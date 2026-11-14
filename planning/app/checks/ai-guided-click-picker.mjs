// check: oneoff owner=ai-guided-click-picker retire-after=never
// Clicks the "Tester" tile of the profile picker that covers the window (test instance only). Usage: node ai-guided-click-picker.mjs [port]
const port = process.argv[2] ?? '9333'
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const page = targets.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
  await send('Input.dispatchMouseEvent', { type, x: 625, y: 440, button: 'left', clickCount: 1 })
  await new Promise((r) => setTimeout(r, 150))
}
await new Promise((r) => setTimeout(r, 2500))
console.log('clicked')
ws.close()
process.exit(0)
