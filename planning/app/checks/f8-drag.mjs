// check: oneoff owner=f8-drag retire-after=never
// Usage: node planning/app/checks/f8-drag.mjs <selector> <dx> <dy> <release|esc> <hold.png>
// Real mouse drag (CDP Input) from the centre of the first element matching <selector>: press, move in steps, screenshot while held, then release or press Esc.
import { writeFileSync } from 'node:fs'
const [selector, dxs, dys, mode, shotPath] = process.argv.slice(2)
const targets = await (await fetch('http://127.0.0.1:9333/json')).json()
const page = targets.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? targets.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value
const c = await ev(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
if (!c) { console.log('no element'); process.exit(1) }
const dx = Number(dxs), dy = Number(dys)
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y })
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', buttons: 1, clickCount: 1 })
for (let i = 1; i <= 6; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x + (dx * i) / 6, y: c.y + (dy * i) / 6, button: 'left', buttons: 1 }); await wait(40) }
await wait(250)
const readout = await ev(`document.querySelector('.layout-size')?.textContent ?? null`)
const shot = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync(shotPath, Buffer.from(shot.result.data, 'base64'))
if (mode === 'esc') {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
}
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x + dx, y: c.y + dy, button: 'left', buttons: 0, clickCount: 1 })
await wait(300)
console.log(JSON.stringify({ readout, layout: await ev(`JSON.stringify(window.__mmPreview.project.arrangement.scenes[0].layout).slice(0, 120)`), undo: await ev(`document.querySelector('button[title^="Undo"]')?.title ?? null`) }))
ws.close()
process.exit(0)
