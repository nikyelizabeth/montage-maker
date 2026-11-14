// check: regression owner=qb-long-capture retire-after=never
// QB-music-pro-readiness-1 cp1: long two-input capture through the SHIPPED disk writer (recPull -> main process -> encrypted/plain
// take files), not the 64 MiB test sink. The service is started with --stream-test-recording (MM_TEST_STREAM_RECORDING=1, test hooks
// only) so pulled frames leave the service queue as in production. Real-time null clock, 48 kHz, 2 armed inputs, light UI poll.
// Pass = 0 lost, 0 dropped, equal frames on both inputs, kept pace with wall time, two clips whose length equals the captured frames.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qb-long-capture.mjs --seconds=600
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const SECONDS = Number(process.argv.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? 600)
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
const app = await startFresh({ port: 9434, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_STREAM_RECORDING: '1' } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
const metrics = { seconds: SECONDS, samples: [], hardware: { cpu: os.cpus()[0]?.model, cores: os.cpus().length, ramGB: Math.round(os.totalmem() / 2 ** 30), sampleRate: 48000, bufferFrames: 'null clock (default chunk)', tracks: 2, plugins: 0, voices: 0 } }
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
  while (Date.now() - t0 < SECONDS * 1000) {
    await wait(10000)
    const s = await app.ev(`return (await window.api.audio.rec.status())`).catch(() => null)
    const mem = await app.ev(`return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null`).catch(() => null)
    metrics.samples.push({ t: Math.round((Date.now() - t0) / 1000), frames: s?.status?.tracks?.map((x) => x.recordedFrames), lost: s?.status?.tracks?.map((x) => x.lostFrames), dropped: s?.status?.sinkDroppedFrames, xruns: s?.xruns, rendererHeapMB: mem })
  }
  const last = await app.ev(`return (await window.api.audio.rec.status())`)
  const elapsed = (Date.now() - t0) / 1000
  await app.ev(`document.querySelector('[data-testid="rec-stop"]')?.click(); return true`)
  const st = last?.status
  const frames = st?.tracks?.map((x) => x.recordedFrames) ?? []
  check('no lost or dropped frames', st && st.sinkDroppedFrames === 0 && st.tracks.every((x) => x.lostFrames === 0), { lost: st?.tracks?.map((x) => x.lostFrames), dropped: st?.sinkDroppedFrames, xruns: last?.xruns })
  check('both inputs captured the same frame count', frames.length === 2 && frames[0] === frames[1], frames)
  check('capture ran past the old 174.76 s test-sink cap', frames[0] / 48000 > 174.76, { seconds: +(frames[0] / 48000).toFixed(2) })
  check('capture kept pace with wall time (within 2 %)', frames[0] > 0 && Math.abs(frames[0] / 48000 - elapsed) / elapsed < 0.02, { seconds: +(frames[0] / 48000).toFixed(2), elapsed: +elapsed.toFixed(2) })
  const clips = await poll(`const c = [...document.querySelectorAll('[data-testid="music-clip"]')]; return c.length >= 2 ? c.map((x) => Number(x.dataset.length)) : null`, 60000)
  check('two clips placed, length equals captured frames (clip >= status before Stop, and not more than 1 s longer)', clips?.length === 2 && clips[0] === clips[1] && clips.every((n) => n >= frames[0] && n - frames[0] <= 48000), { clips, beforeStop: frames[0] })
  metrics.xruns = last?.xruns
  metrics.clips = clips
  metrics.frames = frames
  metrics.elapsed = elapsed
} catch (e) {
  check('capture ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
writeFileSync(path.join(shotsDir, 'qb-long-capture.json'), JSON.stringify({ results, metrics }, null, 1))
const failed = results.filter((r) => !r.pass)
console.log(`${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
