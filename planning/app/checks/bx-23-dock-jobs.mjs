// check: oneoff owner=bx-23-dock-jobs retire-after=never
// BX: dock the Browser back from the editor window, wait for the jobs, list the Library.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const t = await (await fetch('http://127.0.0.1:9333/json')).json()
const p = t.find((x) => x.type === 'page' && !x.url.includes('view=') && x.url.startsWith('file:'))
const ws = new WebSocket(p.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let i = 0
const pend = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
const send = (method, params = {}) => new Promise((res) => { const k = ++i; pend.set(k, res); ws.send(JSON.stringify({ id: k, method, params })) })
const ev = async (body) => (await send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
await ev(`await window.api.workspace.dockAll(); await new Promise((r)=>setTimeout(r,1500))`)
const jobs = await ev(`const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t); find('Jobs')?.click(); await new Promise((r)=>setTimeout(r,2500)); const x = document.body.innerText.replace(/\\s+/g, ' '); return x.slice(x.indexOf('Archive all finished'), x.indexOf('Archive all finished') + 700)`)
const lib = await ev(`const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t); find('Library')?.click(); await new Promise((r)=>setTimeout(r,1500)); const x = document.body.innerText.replace(/\\s+/g, ' '); return x.slice(x.indexOf('select all ('), x.indexOf('select all (') + 500)`)
console.log(JSON.stringify({ jobs, lib }, null, 1))
process.exit(0)
