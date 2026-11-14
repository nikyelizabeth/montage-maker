// check: oneoff owner=bx-20-popout retire-after=never
// BX: the same dialog in the pop-out Browser window: pop out, open Extract & Convert, check it is in front/focused, Esc, then run one conversion.
// Run: node planning/app/checks/bx-20-popout.mjs   (test instance with -Hooks, test server on 9355, Library created)
import { mkdirSync, writeFileSync } from 'node:fs'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const list = async () => await (await fetch('http://127.0.0.1:9333/json')).json()
function conn(p) {
  return new Promise(async (resolve) => {
    const ws = new WebSocket(p.webSocketDebuggerUrl)
    await new Promise((r) => (ws.onopen = r))
    let i = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    const send = (method, params = {}) => new Promise((res) => { const k = ++i; pend.set(k, res); ws.send(JSON.stringify({ id: k, method, params })) })
    resolve({ send, ev: async (body) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? 'ERR ' + (r.result.exceptionDetails.exception?.description ?? '') : r.result?.result?.value }, ws })
  })
}
const isEd = (x) => x.type === 'page' && !x.url.includes('view=') && !x.url.includes('text-worker')
let t = await list()
const ed = await conn(t.find(isEd))
await ed.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Browser')?.click(); await new Promise((r)=>setTimeout(r,800)); [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Pop out')?.click(); await new Promise((r)=>setTimeout(r,2500));`)
t = await list()
const pt = t.find((x) => x.type === 'page' && x.url.includes('view=browser'))
const out = { popoutTarget: pt?.url ?? null }
if (!pt) { console.log(JSON.stringify(out)); process.exit(1) }
const pop = await conn(pt)
await pop.ev(`await new Promise((r)=>setTimeout(r,1500))`)
const s0 = await pop.ev(`const s = await window.api.browser.get(); return { active: s.state.active, tabs: s.state.tabs.map((t) => t.url) }`)
out.state = s0
await pop.ev(`const s = await window.api.browser.get(); await window.api.browser.do('go', { id: s.state.active, text: 'http://127.0.0.1:9355/' }); await new Promise((r)=>setTimeout(r,2000))`)
out.open = await pop.ev(`await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' }); await new Promise((r)=>setTimeout(r,1000));
const m = document.querySelector('.modal-backdrop .modal'); const rect = m?.getBoundingClientRect(); const top = rect ? document.elementFromPoint(rect.x + 30, rect.y + 30) : null;
return { dialog: !!m, inFront: !!(top && m.contains(top)), focused: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName, source: document.querySelector('[data-testid="media-dialog-source"]')?.textContent, hiddenMsg: !!document.querySelector('.browser-start') }`)
mkdirSync('planning/app/shots', { recursive: true })
if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await pop.send('Page.bringToFront')
await wait(300)
const shot = await pop.send('Page.captureScreenshot', { format: 'png' })
writeFileSync('planning/app/shots/bx-20-popout-dialog.png', Buffer.from(shot.result.result?.data ?? shot.result.data, 'base64'))
out.esc = await pop.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r)=>setTimeout(r,800)); return { backdrop: !!document.querySelector('.modal-backdrop'), hiddenMsg: !!document.querySelector('.browser-start') }`)
const shot2 = await pop.send('Page.captureScreenshot', { format: 'png' })
writeFileSync('planning/app/shots/bx-20-popout-after-esc.png', Buffer.from(shot2.result.result?.data ?? shot2.result.data, 'base64'))
// A conversion from the pop-out into the Library (video -> WebM), name set.
out.run = await pop.ev(`const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const setSel = (el, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('change', { bubbles: true })) }
const setInp = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' }); await wait(900)
setSel(document.querySelector('select[aria-label="Format"]'), 'webm'); await wait(300)
const lab = (re) => [...document.querySelectorAll('.modal label')].find((l) => re.test(l.textContent))
const dl = lab(/Save normal files/)?.querySelector('input'); if (dl?.checked) dl.click(); await wait(200)
const li = lab(/Add to the Library/)?.querySelector('input'); if (li && !li.checked) li.click(); await wait(300)
setInp(document.querySelector('input[aria-label="File name"]'), 'bx-popout-webm'); await wait(200)
btn('Start')?.click(); await wait(1500)
return { backdrop: !!document.querySelector('.modal-backdrop'), err: document.querySelector('.modal [role="alert"]')?.textContent ?? null }`)
console.log(JSON.stringify(out, null, 1))
process.exit(0)
