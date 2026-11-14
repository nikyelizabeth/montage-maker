// check: oneoff owner=f5-09-detached retire-after=never
// F5b: in the detached Timeline window, a layer's opacity from its row menu reaches the editor as one undo step; the group folds there too.
import { writeFileSync } from 'node:fs'
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
function conn(p) {
  return new Promise(async (resolve) => {
    const ws = new WebSocket(p.webSocketDebuggerUrl)
    await new Promise((r) => (ws.onopen = r))
    let i = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    const send = (method, params = {}) => new Promise((res) => { const k = ++i; pend.set(k, res); ws.send(JSON.stringify({ id: k, method, params })) })
    resolve({ ev: async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value, send, ws })
  })
}
const viewT = t.find((x) => x.url.includes('view=timeline'))
if (!viewT) { console.log('no detached timeline window'); process.exit(1) }
const view = await conn(viewT)
const ed = await conn(t.find((x) => !x.url.includes('view=') && !x.url.includes('text-worker') && x.type === 'page'))
const op = () => ed.ev('(window.__mmPreview.project.render.effects?.background?.value?.layers?.[0]?.opacity ?? null)')
const undoTitle = () => ed.ev('(document.querySelector(\'button[title^="Undo"]\')?.title ?? null)')
const before = await op()
const rows = await view.ev(`(async()=>{
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
  const s=document.querySelector('.tl-scroll'); const R=s.getBoundingClientRect()
  const props=s[Object.keys(s).find(k=>k.startsWith('__reactProps'))]
  const call=(type,x,y)=>props['on'+type]({clientX:x,clientY:y,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,buttons:1,pointerId:1,button:0,preventDefault(){},stopPropagation(){}})
  call('ContextMenu', R.left+40, R.top+52+9)
  await wait(400)
  const items=[...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
  const b=items.find(x=>/Opacity 50%/.test(x.textContent)); b?.click()
  await wait(1200)
  return {items: items.length, picked: !!b, top: R.top}
})()`)
await new Promise((r) => setTimeout(r, 800))
const after = await op()
const title = await undoTitle()
const shot = await view.send('Page.captureScreenshot', { format: 'png' })
writeFileSync('planning/app/shots/f5-09-detached.png', Buffer.from(shot.result.data, 'base64'))
console.log(JSON.stringify({ rows, before, after, editorUndo: title, pass: after === 0.5 && /Background layer opacity/.test(title ?? '') }))
process.exit(0)
