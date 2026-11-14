// check: oneoff owner=f5-09b-detached retire-after=never
// F5b: the detached window's own Undo takes the opacity back; clicking the Backgrounds header folds the group there (view state), then unfolds.
import { writeFileSync } from 'node:fs'
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
async function conn(p) {
  const ws = new WebSocket(p.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let i = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
  const send = (method, params = {}) => new Promise((res) => { const k = ++i; pend.set(k, res); ws.send(JSON.stringify({ id: k, method, params })) })
  return { ev: async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value, send }
}
const view = await conn(t.find((x) => x.url.includes('view=timeline')))
const ed = await conn(t.find((x) => !x.url.includes('view=') && !x.url.includes('text-worker') && x.type === 'page'))
const op = () => ed.ev('(window.__mmPreview.project.render.effects?.background?.value?.layers?.[0]?.opacity ?? null)')
await view.ev('[...document.querySelectorAll("button")].find((b)=>b.textContent.trim()==="Undo")?.click()')
await new Promise((r) => setTimeout(r, 1000))
const afterUndo = await op()
const fold = `(async()=>{
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
  const s=document.querySelector('.tl-scroll'); const R=s.getBoundingClientRect()
  const props=s[Object.keys(s).find(k=>k.startsWith('__reactProps'))]
  props.onPointerDown({clientX:R.left+40,clientY:R.top+36+8,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,buttons:1,pointerId:1,button:0,preventDefault(){},stopPropagation(){}})
  await wait(600)
  return true
})()`
await view.ev(fold)
const shot = await view.send('Page.captureScreenshot', { format: 'png' })
writeFileSync('planning/app/shots/f5-09b-detached-folded.png', Buffer.from(shot.result.data, 'base64'))
await view.ev(fold)
console.log(JSON.stringify({ afterUndo, pass: afterUndo === 0.45 }))
process.exit(0)
