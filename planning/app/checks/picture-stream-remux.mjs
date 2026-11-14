// check: oneoff owner=picture-stream-remux retire-after=never
// PERF-export-picture-stream-cache-remux (3514na) cp2/cp3, real app (run after `npm run build`):
//   node planning/app/checks/picture-stream-remux.mjs
// Isolated data under %TEMP% (lib/fresh.mjs; the shared fixture is copied, never written). One project (2 photo panels, 3 s, 1280x720),
// two mixes (sine 440 Hz / 660 Hz WAV). Run 1: MM_PICTURE_STREAM=0 (today's single pass) exports mix A and mix B.
// Run 2 (same data folder, picture stream on): mix A -> picture stream made + muxed; mix B -> remux (no compose/encode).
// Pass: decoded video and audio MD5s of run 2 equal run 1 for each mix, exactly one picture_ file in the render cache, no new
// segment/scene file and the picture file unchanged by the remux; the remux export is much faster.
import { execFileSync } from 'node:child_process'
import { readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const repo = process.cwd()
const ff = path.join(repo, 'vendor', 'ffmpeg', 'ffmpeg.exe')
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const md5 = (file, stream) =>
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', `0:${stream}`, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })
    .split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop().trim())
const same = (a, b) => a.length > 0 && a.length === b.length && a.every((x, i) => x === b[i])

// --big (cp5 re-measure): 16 photo panels (4x4), 1920x1080, 20 s scene (40 s with two scenes, range 0.5 s .. 2*SCENE-1 s).
const BIG = process.argv.includes('--big')
const SCENE = BIG ? 20 : 3
const RANGE = { start: 0.5, end: SCENE * 2 - 1 }
const opts = { port: 9417, env: { MM_PICTURE_STREAM: '0' } }
const app = await startFresh(opts)
const cache = path.join(app.data, 'render-cache')
const listCache = () => {
  try {
    return Object.fromEntries(readdirSync(cache).map((n) => [n, statSync(path.join(cache, n)).size]))
  } catch {
    return {}
  }
}
const mixes = {}
for (const [k, hz] of [['A', 440], ['B', 660]]) {
  mixes[k] = app.path(`mix${k}.wav`)
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:sample_rate=48000:duration=${SCENE * 2}`, '-ac', '2', mixes[k]], { windowsHide: true })
}
const outDir = app.path('export')
/** Page code: `project`'s scene twice (two scenes, 6 s) when `multi`. */
const twoScenes = (multi) => `if (${multi}) {
  const a = project.arrangement;
  const sc = a.scenes[0];
  const b = JSON.parse(JSON.stringify(sc));
  b.id = sc.id + '-b'; b.start = sc.start + sc.duration;
  b.panels = b.panels.map((p) => ({ ...p, id: p.id + 'b', clips: p.clips.map((c) => ({ ...c, id: c.id + 'b' })) }));
  a.scenes = [sc, b]; a.duration = sc.duration * 2; a.mediaDuration = a.duration;
}`
/** `multi`: the scene twice (6 s, two scenes) exported as the range 0.5-5.0 s: the multi-scene path with a cut. */
async function exportWith(mix, name, multi = false) {
  const track = { id: 'pst-' + name, path: mix, name: path.basename(mix), duration: SCENE * 2 }
  const request = multi ? { scope: 'range', range: RANGE, name, collision: 'replace' } : { scope: 'all', name, collision: 'replace' }
  const t0 = Date.now()
  const res = await app.ev(`
const s = await window.api.getSettings();
await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} });
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
project.audio = [${JSON.stringify(track)}];
${twoScenes(multi)}
const id = await window.api.addRenderJob(project, [], ${JSON.stringify(request)});
let job = null;
for (let i = 0; i < 3000; i++) {
  await new Promise((r) => setTimeout(r, 100));
  job = (await window.api.jobs.list()).find((j) => j.id === id);
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break;
}
return { status: job?.status ?? null, error: job?.error ?? null, file: job?.outputs?.[0] ?? null };`, 320000)
  const ms = Date.now() - t0
  if (res.status !== 'done' || !res.file) throw new Error(`Export ${name} did not finish: ${JSON.stringify(res)}`)
  return { file: res.file, ms }
}

/** The Export window's estimate for the project with `mix`: the first output's strategy and reason (cp4). */
async function planOf(mix, multi = false) {
  const track = { id: 'pst-plan', path: mix, name: path.basename(mix), duration: SCENE * 2 }
  const request = multi ? { scope: 'range', range: RANGE, name: 'plan', collision: 'replace' } : { scope: 'all', name: 'plan', collision: 'replace' }
  return app.ev(`
const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
project.audio = [${JSON.stringify(track)}];
${twoScenes(multi)}
const r = await window.api.estimateExport(project, ${JSON.stringify(request)}, 4242);
const b = r.estimate?.batches?.[0];
return b ? { strategy: b.strategy, reason: b.reason, stages: b.stages.map((s) => s.stage + ':' + s.mid.toFixed(2)) } : { error: r.error ?? (r.stale ? 'stale' : 'none') };`, 60000)
}

const timings = {}
try {
  const grid = Array.from({ length: 16 }, (_, i) => ({
    rect: { x: (i % 4) / 4, y: Math.floor(i / 4) / 4, w: 0.25, h: 0.25 },
    media: `images/photo${String((i % 10) + 1).padStart(2, '0')}.png`
  }))
  const file = await app.makeProject({
    name: 'picture-stream',
    sceneLength: SCENE,
    ...(BIG ? { resolution: '1920x1080' } : {}),
    panels: BIG
      ? grid
      : [
          { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
          { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
        ]
  })
  await app.open(file)
  // Run 1: today's single pass.
  const lA = await exportWith(mixes.A, 'legacy-A')
  const lB = await exportWith(mixes.B, 'legacy-B')
  const lmA = await exportWith(mixes.A, 'legacy-multi-A', true)
  const lmB = await exportWith(mixes.B, 'legacy-multi-B', true)
  timings.legacyA = lA.ms
  timings.legacyB = lB.ms
  timings.legacyMultiA = lmA.ms
  timings.legacyMultiB = lmB.ms
  check('run 1 (MM_PICTURE_STREAM=0) writes no picture stream', !Object.keys(listCache()).some((n) => n.startsWith('picture_')), Object.keys(listCache()).length)

  // Run 2: same data folder, picture stream on.
  opts.env.MM_PICTURE_STREAM = '1'
  await app.open(file)
  const before = listCache()
  const plan0 = await planOf(mixes.A)
  check('estimate before the first picture-stream export: full', plan0.strategy === 'full' && /new or changed/.test(plan0.reason ?? ''), plan0)
  const mA = await exportWith(mixes.A, 'picture-A')
  timings.madeA = mA.ms
  const afterMade = listCache()
  const pics = Object.keys(afterMade).filter((n) => n.startsWith('picture_'))
  check('mix A: exactly one picture stream kept in the render cache', pics.length === 1 && !Object.keys(afterMade).some((n) => n.includes('.part')), pics)
  check('mix A: no other new cache file (segments reused)', Object.keys(afterMade).filter((n) => !(n in before) && !n.startsWith('picture_')).length === 0)
  check('mix A: decoded video equals today\'s path', same(md5(mA.file, 'v'), md5(lA.file, 'v')), md5(mA.file, 'v').length)
  check('mix A: decoded audio equals today\'s path', same(md5(mA.file, 'a'), md5(lA.file, 'a')), md5(mA.file, 'a').length)

  // Timing only: the same "made" export again in the warm app (the picture stream removed first), and today's path is not
  // re-run here, so compare with legacyB (today's re-export with all segments cached).
  rmSync(path.join(cache, pics[0]), { force: true })
  const mA2 = await exportWith(mixes.A, 'picture-A2')
  timings.madeA2 = mA2.ms
  check('mix A again (picture stream made a second time): same decoded video', same(md5(mA2.file, 'v'), md5(lA.file, 'v')))
  const plan1 = await planOf(mixes.B)
  check('estimate after it, only the sound changed: remux with its reason', plan1.strategy === 'remux' && /nothing is re-encoded/.test(plan1.reason ?? ''), plan1)
  const rB = await exportWith(mixes.B, 'picture-B')
  timings.remuxB = rB.ms
  const afterRemux = listCache()
  // (Reused cache files get their time touched for the LRU cap, so names and sizes are compared, not times.)
  const changed = Object.keys(afterRemux).filter((n) => !(n in afterMade) || afterRemux[n] !== afterMade[n])
  check('mix B (only the sound changed): no new or rewritten cache file, the same picture stream', changed.length === 0 && Object.keys(afterRemux).filter((n) => n.startsWith('picture_')).join() === pics.join(), changed)
  check('mix B: decoded video equals today\'s path (and the picture stream export of mix A)', same(md5(rB.file, 'v'), md5(lB.file, 'v')) && same(md5(rB.file, 'v'), md5(mA.file, 'v')))
  check('mix B: decoded audio equals today\'s path with mix B', same(md5(rB.file, 'a'), md5(lB.file, 'a')))
  check('mix B: the new mix is really in it', !same(md5(rB.file, 'a'), md5(mA.file, 'a')))
  check('mix B export (remux) is faster than today\'s export of the same edit', rB.ms < lB.ms, timings)

  // Two scenes + range (the multi-scene path: cached scene composites joined, cut, encoded once = the picture stream).
  const mmA = await exportWith(mixes.A, 'picture-multi-A', true)
  timings.madeMultiA = mmA.ms
  const afterMultiMade = listCache()
  const pics2 = Object.keys(afterMultiMade).filter((n) => n.startsWith('picture_'))
  check('2 scenes + range, mix A: a second picture stream kept', pics2.length === 2, pics2)
  check('2 scenes + range, mix A: frames ' + md5(mmA.file, 'v').length + ', decoded video equals today\'s path', same(md5(mmA.file, 'v'), md5(lmA.file, 'v')))
  check('2 scenes + range, mix A: decoded audio equals today\'s path', same(md5(mmA.file, 'a'), md5(lmA.file, 'a')))
  const plan2 = await planOf(mixes.B, true)
  check('estimate, 2 scenes + range after its picture stream: remux', plan2.strategy === 'remux', plan2)
  const mmB = await exportWith(mixes.B, 'picture-multi-B', true)
  timings.remuxMultiB = mmB.ms
  const afterMultiRemux = listCache()
  const changed2 = Object.keys(afterMultiRemux).filter((n) => !(n in afterMultiMade) || afterMultiRemux[n] !== afterMultiMade[n])
  check('2 scenes + range, mix B: remuxed (no new or rewritten cache file)', changed2.length === 0, changed2)
  check('2 scenes + range, mix B: decoded video and audio equal today\'s path', same(md5(mmB.file, 'v'), md5(lmB.file, 'v')) && same(md5(mmB.file, 'a'), md5(lmB.file, 'a')))
  check('2 scenes + range, mix B remux is faster than today\'s', mmB.ms < lmB.ms, { remux: mmB.ms, legacy: lmB.ms })
} catch (error) {
  check('check ran to completion', false, String(error?.stack ?? error))
} finally {
  await app.stop()
}
const out = path.join(shotsDir, `picture-stream-remux${BIG ? '-big' : ''}.json`)
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), big: BIG, scene: SCENE, timings, results }, null, 1))
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`, JSON.stringify(timings))
process.exit(results.every((x) => x.pass) ? 0 : 1)
