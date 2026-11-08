// Usage: node planning/app/click.mjs <x> <y> [WIDTHxHEIGHT]   (CSS pixels; sends a real mouse click to the test instance)
const [x, y, size] = process.argv.slice(2)
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
const page = targets.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
if (size && /^\d+x\d+$/.test(size)) {
  const [w, h] = size.split('x').map(Number)
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
  await new Promise((res) => setTimeout(res, 500))
}
const p = { x: Number(x), y: Number(y), button: 'left', clickCount: 1 }
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y })
await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p })
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p })
ws.close()
process.exit(0)
