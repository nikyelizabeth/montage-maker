// check: oneoff owner=perf-edit-run retire-after=never
// PERF-editing-performance: editing latency on a heavy project (100 scenes x 12 panels, 8 keyframed clips, 3 texts).
// Run: node planning/app/checks/perf-edit-run.mjs [label]   (after npm run build). Targets are soft warnings only.
// Writes planning/app/shots/perf-<label>.json and prints the numbers.
import { writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'
import { buildHeavy } from './lib/heavy.mjs'

const label = process.argv[2] ?? 'run'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TARGETS = { scrubP95Ms: 100, dragFps: 30, undoRedoMs: 150, autoDroppedFrames: 0 }
const out = { label, machine: `${os.cpus()[0].model.trim()} x${os.cpus().length}, ${Math.round(os.totalmem() / 2 ** 30)} GB`, targets: TARGETS, results: {}, warnings: [] }
const warn = (m) => { out.warnings.push(m); console.log('WARN', m) }
let app
try {
  app = await startFresh({ port: 9374 })
  const h = await buildHeavy(app)
  await app.open(h.file)
  await sleep(4000)
  // Quick mode has a read-only timeline: switch to Advanced (editable timeline), then the Preview step.
  const mode = await app.ev(`const a = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); a?.click(); await new Promise((r) => setTimeout(r, 2500)); const b = [...document.querySelectorAll('button')].find((x) => /Preview$/.test(x.textContent.trim()) && /^\\d/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 2500)); return { adv: !!a, step: !!b, label: document.querySelector('.tl-scroll')?.getAttribute('aria-label') }`)
  out.results.mode = mode
  if (!/Delete removes/.test(mode.label ?? '')) warn('the timeline is not editable here; edit latency cannot be measured')
  // Let proxies for the 12 clips finish.
  for (let i = 0; i < 60; i++) {
    const p = await app.ev(`return window.__mmPreview.getState().preparing`)
    if (p.total === 0 || p.ready + p.failed >= p.total) break
    await sleep(1000)
  }
  const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(1) : null }

  // 1. scrub-to-frame at Full quality: seek to random times, wait until the exact frame is drawn.
  const scrub = await app.ev(`
const e = window.__mmPreview; e.setQuality('full'); e.pause();
const d = []; let unsettled = 0;
for (let i = 0; i < 60; i++) { const t = Math.random() * (e.getState().duration - 1); const t0 = performance.now(); e.seek(t); const ok = await e.settled(5000); if (!ok) unsettled++; d.push(performance.now() - t0); }
return { d, unsettled };`, 120000)
  out.results.scrub = { n: scrub.d.length, p50: pct(scrub.d, 0.5), p95: pct(scrub.d, 0.95), max: pct(scrub.d, 1), unsettled: scrub.unsettled }
  if (out.results.scrub.p95 > TARGETS.scrubP95Ms) warn(`scrub p95 ${out.results.scrub.p95} ms > ${TARGETS.scrubP95Ms}`)

  // 2. playback for 10 s at Full and at Auto: frame gaps (rAF) over 50 ms count as dropped (30 fps content).
  const play = (q) => app.ev(`
const e = window.__mmPreview; e.pause(); e.setQuality(${JSON.stringify(q)}); e.seek(1); await e.settled(5000);
const gaps = []; let last = performance.now(); let run = true;
const tick = () => { const n = performance.now(); gaps.push(n - last); last = n; if (run) requestAnimationFrame(tick); };
requestAnimationFrame(tick); e.play();
await new Promise((r) => setTimeout(r, 10000)); run = false; e.pause();
const st = e.getState();
return { gaps, scale: st.scale, advanced: e.now() - 1 };`, 60000)
  for (const q of ['full', 'auto']) {
    const r = await play(q)
    out.results[`play_${q}`] = { frames: r.gaps.length, dropped: r.gaps.filter((g) => g > 50).length, gapP50: pct(r.gaps, 0.5), gapP95: pct(r.gaps, 0.95), gapMax: pct(r.gaps, 1), endScale: r.scale, playedSeconds: +r.advanced.toFixed(2) }
  }
  if (out.results.play_auto.dropped > TARGETS.autoDroppedFrames) warn(`Auto dropped ${out.results.play_auto.dropped} frames over 10 s`)

  // 3. edits through the real keyboard path on the whole timeline (Ctrl+A selects all 1,200 clips: the worst case).
  // Drag-trim is represented by the frame-nudge edit (same store + preview path per step; a pointer drag could not be aimed
  // reliably at a clip edge from a script). Latency = key press until the Preview holds the changed project and has drawn it.
  await app.ev(`window.__mmPreview.setQuality('full'); window.__mmPreview.seek(0); const s = document.querySelector('.tl-scroll'); s.focus(); return document.activeElement === s`)
  const ws = new WebSocket((await app.targets())[0].webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0; const pend = new Map()
  ws.onmessage = (m) => { const j = JSON.parse(m.data); pend.get(j.id)?.(j) }
  const cdp = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  const key = (type, k, code, vk, mod = 0) => cdp('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers: mod })
  const press = async (k, code, vk, mod) => { await key('keyDown', k, code, vk, mod); await key('keyUp', k, code, vk, mod) }
  const timedKey = async (k, code, vk, mod) => {
    await app.ev(`window.__ref = window.__mmPreview.project; return true`)
    const p = app.ev(`
const e = window.__mmPreview; const t0 = performance.now();
while (e.project === window.__ref && performance.now() - t0 < 5000) await new Promise((r) => requestAnimationFrame(r));
const changed = e.project !== window.__ref; await e.settled(5000); return { ms: performance.now() - t0, changed };`, 20000)
    await sleep(30)
    await press(k, code, vk, mod)
    return p
  }
  await press('a', 'KeyA', 65, 2)
  await sleep(500)
  const nudge = []
  for (let i = 0; i < 8; i++) { const r = await timedKey('ArrowRight', 'ArrowRight', 39, 0); if (r.changed) nudge.push(r.ms); await sleep(800) }
  out.results.nudgeEdit = { n: nudge.length, p50: pct(nudge, 0.5), p95: pct(nudge, 0.95), max: pct(nudge, 1), fps: nudge.length ? +(1000 / pct(nudge, 0.5)).toFixed(1) : null }
  if (!nudge.length) warn('the nudge changed nothing (selection or focus missed): edit latency not measured')
  else if (out.results.nudgeEdit.fps < TARGETS.dragFps) warn(`edit step ${out.results.nudgeEdit.p50} ms (${out.results.nudgeEdit.fps} /s) < ${TARGETS.dragFps} /s`)
  const fr = { changed: nudge.length > 0 }
  const timed = async (k, mod) => {
    await app.ev(`window.__ref = window.__mmPreview.project; return true`)
    const start = await app.ev(`return performance.now()`)
    void start
    const p = app.ev(`
const e = window.__mmPreview; const t0 = performance.now();
while (e.project === window.__ref && performance.now() - t0 < 5000) await new Promise((r) => requestAnimationFrame(r));
const changed = e.project !== window.__ref; await e.settled(5000); return { ms: performance.now() - t0, changed };`, 20000)
    await sleep(30)
    await key('keyDown', k, 'KeyZ', 90, mod); await key('keyUp', k, 'KeyZ', 90, mod)
    return p
  }
  const undo = [], redo = []
  for (let i = 0; i < 3 && fr.changed; i++) {
    const u = await timed('z', 2); const r = await timed('Z', 10)
    if (u.changed) undo.push(u.ms); if (r.changed) redo.push(r.ms)
  }
  out.results.undo = { n: undo.length, ms: undo.map((x) => +x.toFixed(0)), p50: pct(undo, 0.5) }
  out.results.redo = { n: redo.length, ms: redo.map((x) => +x.toFixed(0)), p50: pct(redo, 0.5) }
  for (const k of ['undo', 'redo']) if (out.results[k].p50 > TARGETS.undoRedoMs) warn(`${k} p50 ${out.results[k].p50} ms > ${TARGETS.undoRedoMs}`)
  out.results.keyframeDrag = 'not measured by this script'
  ws.close()
  await app.shot(path.join(shotsDir, `perf-${label}.png`))
} catch (e) {
  out.error = String(e?.stack ?? e)
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, `perf-${label}.json`), JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out, null, 1))
  process.exit(0)
}
