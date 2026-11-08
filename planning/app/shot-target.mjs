// Usage: MM_CDP_PORT=9333 node planning/app/shot-target.mjs <url-substring> <out.png>  — screenshot any page target (pop-outs).
import { writeFileSync } from 'node:fs'
const [sub, out] = process.argv.slice(2)
const t = (await (await fetch(`http://127.0.0.1:${process.env.MM_CDP_PORT ?? 9333}/json`)).json()).find((x) => x.url.includes(sub))
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) { writeFileSync(out, Buffer.from(m.result.data, 'base64')); console.log('saved', out); process.exit(0) } }
ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png' } }))
setTimeout(() => { console.log('timeout'); process.exit(1) }, 15000)
