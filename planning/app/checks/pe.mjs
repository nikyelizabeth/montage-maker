// check: oneoff owner=pe retire-after=never
// Usage: node planning/app/checks/pe.mjs <port|folder-substring> <url-substring|first> <file.js> [out.png]
// Runs an async function body (file.js) in a page of one -Profiles test process, prints the JSON result and,
// when out.png is given, saves a screenshot of that page. <who> is a port number or a substring of the path of the
// process's DevToolsActivePort (see ports.mjs), e.g. "picker-data".
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import os from 'node:os'
const [who, sub, file, out] = process.argv.slice(2)
const base = join(os.tmpdir(), 'mm-c')
const found = []
const walk = (d, depth) => {
  let names = []
  try { names = readdirSync(d) } catch { return }
  for (const n of names) {
    const p = join(d, n)
    if (n === 'DevToolsActivePort') found.push(p)
    else if (depth > 0) { try { if (statSync(p).isDirectory()) walk(p, depth - 1) } catch {} }
  }
}
let port = Number(who)
if (!port) {
  walk(base, 3)
  const hits = []
  for (const f of found.filter((x) => x.includes(who))) {
    const p = Number(readFileSync(f, 'utf8').split(/\r?\n/)[0])
    try { await fetch(`http://127.0.0.1:${p}/json`, { signal: AbortSignal.timeout(1000) }); hits.push({ p, t: statSync(f).mtimeMs }) } catch {}
  }
  hits.sort((a, b) => b.t - a.t)
  if (!hits.length) { console.log('no live process for', who); process.exit(2) }
  port = hits[0].p
}
const pages = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((x) => x.type === 'page')
const t = sub === 'first' ? pages[0] : pages.find((x) => x.url.includes(sub) || x.title.includes(sub))
if (!t) { console.log('no page', sub, pages.map((x) => x.url)); process.exit(3) }
const ws = new WebSocket(t.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m) }
const call = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const r = await call('Runtime.evaluate', { expression: `(async()=>{${readFileSync(file, 'utf8')}})()`, awaitPromise: true, returnByValue: true })
if (r.result?.exceptionDetails) console.log('EXCEPTION', r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
console.log(JSON.stringify(r.result.result?.value ?? r.result, null, 1))
if (out) {
  const s = await call('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(s.result.data, 'base64'))
  console.log('saved', out)
}
process.exit(0)
