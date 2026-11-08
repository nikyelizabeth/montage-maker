// Usage: MM_CDP_PORT=9333 node planning/app/eval-target.mjs <url-substring> <file.js>  — run an async function body in any page target.
import { readFileSync } from 'node:fs'
const [sub, file] = process.argv.slice(2)
const t = (await (await fetch(`http://127.0.0.1:${process.env.MM_CDP_PORT ?? 9333}/json`)).json()).find((x) => (sub.startsWith('$') ? x.url.endsWith(sub.slice(1)) : x.url.includes(sub)))
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) { console.log(JSON.stringify(m.result.result?.value ?? m.result, null, 1)); process.exit(0) } }
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${readFileSync(file, 'utf8')}})()`, awaitPromise: true, returnByValue: true } }))
setTimeout(() => process.exit(1), 15000)
