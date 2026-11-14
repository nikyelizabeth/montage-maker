// check: oneoff owner=bx-24-popout-shot retire-after=never
// BX: in the open pop-out Browser window: accept the first-use notice if shown, then screenshot the format dialog (clipping check).
import { writeFileSync } from 'node:fs'
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
const p = t.find((x) => x.type === 'page' && x.url.includes('view=browser'))
const ws = new WebSocket(p.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let i = 0
const pend = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
const send = (method, params = {}) => new Promise((res) => { const k = ++i; pend.set(k, res); ws.send(JSON.stringify({ id: k, method, params })) })
const ev = async (body) => (await send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
const r = await ev(`const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (!document.querySelector('.modal-backdrop')) { await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' }); await wait(900) }
const acc = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'I understand'); acc?.click(); await wait(900)
const m = document.querySelector('.modal'); const b = m?.getBoundingClientRect()
return { accepted: !!acc, modal: b && [b.x, b.y, b.width, b.height], vp: [innerWidth, innerHeight], scrolls: m && m.scrollHeight > m.clientHeight }`)
if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
await new Promise((r) => setTimeout(r, 300))
const s = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync('planning/app/shots/bx-24-popout-dialog-fit.png', Buffer.from(s.result.data, 'base64'))
console.log(JSON.stringify(r))
process.exit(0)
