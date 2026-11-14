// check: oneoff owner=perf-prof retire-after=never
// CPU profile of (a) the nudge edit on all clips and (b) scrubbing, on the heavy project. Run: node planning/app/checks/perf-prof.mjs
import { startFresh } from './lib/fresh.mjs'
import { buildHeavy } from './lib/heavy.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const app = await startFresh({ port: 9376 })
try {
  const h = await buildHeavy(app)
  await app.open(h.file)
  await sleep(3000)
  await app.ev(`const a = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); a?.click(); await new Promise((r) => setTimeout(r, 3000)); document.querySelector('.tl-scroll').focus(); return true`)
  for (let i = 0; i < 40; i++) { const p = await app.ev(`return window.__mmPreview.getState().preparing`); if (p.ready + p.failed >= p.total) break; await sleep(1000) }
  const ws = new WebSocket((await app.targets())[0].webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0; const pend = new Map()
  ws.onmessage = (m) => { const j = JSON.parse(m.data); pend.get(j.id)?.(j) }
  const cdp = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const press = async (k, code, vk, mod = 0) => { await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers: mod }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers: mod }) }
  const top = (prof, n = 18) => {
    const self = new Map(); const dt = prof.timeDeltas; const byId = new Map(prof.nodes.map((x) => [x.id, x]))
    prof.samples.forEach((sid, i) => { const nd = byId.get(sid); const k = `${nd.callFrame.functionName || '(anon)'} ${nd.callFrame.url.split('/').pop()}:${nd.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0)) })
    const total = [...self.values()].reduce((a, b) => a + b, 0)
    return [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / 1000).toFixed(0)} ms (${((v / total) * 100).toFixed(0)}%) ${k}`)
  }
  const run = async (name, fn) => {
    await cdp('Profiler.enable'); await cdp('Profiler.setSamplingInterval', { interval: 200 }); await cdp('Profiler.start')
    await fn()
    const r = await cdp('Profiler.stop')
    console.log(`\n== ${name}\n` + top(r.result.profile).join('\n'))
  }
  await press('a', 'KeyA', 65, 2)
  await sleep(500)
  await run('nudge x8 (1,200 clips selected)', async () => { for (let i = 0; i < 8; i++) { await press('ArrowRight', 'ArrowRight', 39); await sleep(700) } })
  await run('scrub x40 at Full', async () => {
    await app.ev(`const e = window.__mmPreview; e.setQuality('full'); for (let i = 0; i < 40; i++) { e.seek(Math.random() * (e.getState().duration - 1)); await e.settled(5000) } return 1`, 120000)
  })
} catch (e) { console.log('ERR', String(e?.stack ?? e)) } finally { await app.stop(); process.exit(0) }
