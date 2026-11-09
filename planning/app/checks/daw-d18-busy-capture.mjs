// DAW-D18 busy-UI capture soak: a two-input audio take on the service's REAL-TIME null clock (test hooks: debugNull(2, { realtime: true }))
// while the window is kept busy: Music Studio page switches every second and a 150 ms main-thread block every 500 ms.
// Pass = no lost or dropped frames, the take length matches what was captured, each placed clip has that length, and the
// capture kept pace with wall time. Also reports xruns and page-switch latency (a UI performance metric) during the take.
// STATUS (2026-11-09, DAW-D18): NOT RUNNABLE YET. The service's setNullInput works only on the manual null clock ("no manual null
// clock is open"), so `debugNull(2, { realtime: true })` needs follow-up 3460b cp2 (native test-only real-time null input + the
// audio:debugNull `realtime` option). Until then this check fails at its second step by design; do not count it as evidence.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-d18-busy-capture.mjs [--seconds=30]
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

const SECONDS = Number(process.argv.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? 30)
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
const app = await startFresh({ port: 9433, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const metrics = { seconds: SECONDS, switches: [], blocks: 0, samples: [] }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  check('opens in Music Studio', await poll(`return !!document.querySelector('[data-testid="arrangement"]')`))
  await wait(2500)
  const dev = await app.ev(`await window.api.audio.close(); const d = await window.api.audio.debugNull(2, { realtime: true }); const c = await window.api.audio.rec.configure([[0], [1]]); const a = await window.api.audio.rec.track(0, { armed: true }); const b = await window.api.audio.rec.track(1, { armed: true }); return { d, c: c?.ok, a: a?.ok, b: b?.ok }`)
  check('real-time test interface with two armed inputs', dev.d?.ok && dev.c && dev.a && dev.b, dev)
  await poll(`return !!document.querySelector('[data-testid="rec-start"]')`)
  await wait(900)
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); return true`)
  check('recording started', await poll(`return (await window.api.audio.rec.status())?.status?.recording`))
  const t0 = Date.now()
  const pages = ['music-view-mix', 'music-view-edit', 'music-view-arrange']
  let i = 0
  while (Date.now() - t0 < SECONDS * 1000) {
    const id = pages[i++ % pages.length]
    // Page switch latency: click to the page being current, measured in the page itself.
    const ms = await app.ev(`const b = document.querySelector('[data-testid="${id}"]'); if (!b) return null; const s = performance.now(); b.click(); while (b.getAttribute('aria-current') !== 'page' && performance.now() - s < 3000) await new Promise((r) => requestAnimationFrame(r)); return Math.round(performance.now() - s)`).catch(() => null)
    if (ms !== null) metrics.switches.push(ms)
    // Two deliberate 150 ms main-thread blocks per second.
    for (let k = 0; k < 2; k++) { await app.ev(`const s = performance.now(); while (performance.now() - s < 150) {} return true`); metrics.blocks++; await wait(350) }
    if (i % 2 === 0) {
      const s = await app.ev(`return (await window.api.audio.rec.status())`)
      metrics.samples.push({ t: Math.round((Date.now() - t0) / 1000), frames: s?.status?.tracks?.map((x) => x.recordedFrames), lost: s?.status?.tracks?.map((x) => x.lostFrames), dropped: s?.status?.sinkDroppedFrames, xruns: s?.xruns })
    }
  }
  const last = await app.ev(`return (await window.api.audio.rec.status())`)
  const elapsed = (Date.now() - t0) / 1000
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 400)); document.querySelector('[data-testid="rec-stop"]')?.click(); return true`)
  const st = last?.status
  const frames = st?.tracks?.map((x) => x.recordedFrames) ?? []
  check('no lost or dropped frames during the busy take', st && st.sinkDroppedFrames === 0 && st.tracks.every((x) => x.lostFrames === 0), { lost: st?.tracks?.map((x) => x.lostFrames), dropped: st?.sinkDroppedFrames, xruns: last?.xruns })
  check('both inputs captured the same frame count', frames.length === 2 && frames[0] === frames[1], frames)
  check('capture kept pace with wall time (within 10 %)', frames[0] > 0 && Math.abs(frames[0] / 48000 - elapsed) / elapsed < 0.1, { seconds: +(frames[0] / 48000).toFixed(2), elapsed: +elapsed.toFixed(2) })
  const clips = await poll(`const c = [...document.querySelectorAll('[data-testid="music-clip"]')]; return c.length >= 2 ? c.map((x) => Number(x.dataset.length)) : null`, 30000)
  check('two clips placed, each at least as long as the status read before Stop', clips?.length === 2 && clips.every((n) => n >= frames[0]) && clips[0] === clips[1], { clips, beforeStop: frames[0] })
  const sorted = [...metrics.switches].sort((a, b) => a - b)
  metrics.switchMs = { n: sorted.length, median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted.at(-1) }
  metrics.xruns = last?.xruns
  check('page switches stayed responsive during capture (p95 under 500 ms)', metrics.switchMs.n > 0 && metrics.switchMs.p95 < 500, metrics.switchMs)
  await app.shot(path.join(shotsDir, 'daw-d18-busy-capture.png'))
} catch (e) {
  check('soak ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
writeFileSync(path.join(shotsDir, 'daw-d18-busy-capture.json'), JSON.stringify({ results, metrics }, null, 1))
console.log('metrics', JSON.stringify({ switchMs: metrics.switchMs, blocks: metrics.blocks, xruns: metrics.xruns }))
const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
