// check: oneoff owner=k4-run retire-after=never
// K4: clip speed, reverse, freeze: Preview vs export frames and durations. Run: node planning/app/checks/k4-run.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8, preview: path.basename(r.previewPng), export: path.basename(r.exportPng) })
let app
try {
  app = await startFresh({ port: 9374 })
  const file = await app.makeProject({ name: 'k4', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { kind: 'video', width: 640, height: 360, naturalDuration: 3 } }] })
  await app.open(file)
  await wait(1500)
  const state = () => app.ev(`
const a = window.__mmPreview.project.arrangement; const sc = a.scenes[0]; const p = sc.panels[0];
return { duration: a.duration, clips: p.clips.map((c) => ({ id: c.id, d: c.duration, in: c.in ?? 0, speed: c.speed ?? 1, rev: !!c.reverse, frz: !!c.freeze })), ref: { scene: sc.id, panel: p.id, clip: p.clips[0].id } }`)
  const op = async (name, args) => {
    const r = await app.ev(`
const r = await window.__mmOps.apply({ v: 1, label: 'k4', ops: [{ id: 'o', op: ${JSON.stringify(name)}, args: ${JSON.stringify(args)} }] }, 'user');
await new Promise((r) => setTimeout(r, 1000));
return r?.ok ?? r`)
    return r
  }
  const s0 = await state()
  rec('baseline project', s0.clips.length >= 1, s0)
  const ref = s0.ref
  const SH = -0.5 / 30 // grab the export frame with the same number as the Preview's
  const cmp = (o) => app.compare({ exportShift: SH, ...o })
  const c0 = await cmp({ t: 1, tag: 'k4-base' })
  rec('baseline Preview vs export (control)', c0.meanAbsDiff < 3, small(c0))
  app.frameFromFile(c0.exportFile, 2.95, path.join(shotsDir, 'k4-base-end.png'))

  // 2x, length kept (ripple off): the clip uses twice the video.
  let r = await op('clip.set', { ref, speed: 2, ripple: false })
  let s = await state()
  rec('2x ripple off: length unchanged, speed stored', s.duration === s0.duration && s.clips[0].speed === 2, { r, ...s })
  for (const t of [0.5, 1.5]) {
    const c = await cmp({ t, tag: `k4-2x-${t}` })
    rec(`2x frame at ${t}s Preview vs export`, c.meanAbsDiff < 6, small(c))
  }
  await app.shot(path.join(shotsDir, 'k4-2x.png'))

  // 0.5x
  r = await op('clip.set', { ref, speed: 0.5, ripple: false })
  const c05 = await cmp({ t: 1, tag: 'k4-half' })
  rec('0.5x frame at 1s Preview vs export', c05.meanAbsDiff < 6, small(c05))

  // Ripple on: 2x halves the clip.
  r = await op('clip.set', { ref, speed: 1 })
  s = await state()
  r = await op('clip.set', { ref, speed: 2 })
  const s2 = await state()
  rec('2x ripple on: clip is half as long', Math.abs(s2.clips[0].d - s.clips[0].d / 2) < 0.05, { before: s.clips[0].d, after: s2.clips[0].d, total: s2.duration })
  const tail = await cmp({ t: s2.duration - 0.2, tag: 'k4-2x-end' })
  rec('2x (shortened) last frames Preview vs export', tail.meanAbsDiff < 6, small(tail))

  // Reverse
  r = await op('clip.set', { ref, speed: 1, reverse: true, ripple: false })
  s = await state()
  rec('reverse stored', s.clips[0].rev === true && s.clips[0].speed === 1, s)
  for (const t of [0.3, 1.5]) {
    const c = await cmp({ t, tag: `k4-rev-${t}` })
    rec(`reverse frame at ${t}s Preview vs export`, c.meanAbsDiff < 6, small(c))
  }
  await app.shot(path.join(shotsDir, 'k4-reverse.png'))

  // Freeze: back to a normal 3 s clip, freeze at 1 s for 1 s (the scene keeps its set length of 3 s).
  r = await op('clip.set', { ref, reverse: false })
  r = await op('clip.trim', { ref, duration: 3 })
  const before = await state()
  r = await op('clip.freeze', { ref, at: 1, seconds: 1 })
  s = await state()
  const lane = s.clips.map((c) => `${c.frz ? 'F' : 'C'}${c.d.toFixed(2)}@${c.in.toFixed(2)}`)
  rec('freeze: a still clip was inserted between the two halves', s.clips.length === 3 && s.clips[1].frz && Math.abs(s.clips[1].d - 1) < 0.01 && Math.abs(s.clips[1].in - 1) < 0.05 && Math.abs(s.clips[2].in - 1) < 0.05, { r, before: before.duration, total: s.duration, lane })
  for (const t of [0.5, 1.2, 1.8, 2.5]) {
    const c = await cmp({ t, tag: `k4-frz-${t}` })
    rec(`freeze: frame at ${t}s Preview vs export`, c.meanAbsDiff < 6, small(c))
  }
  await app.shot(path.join(shotsDir, 'k4-freeze.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'k4-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
