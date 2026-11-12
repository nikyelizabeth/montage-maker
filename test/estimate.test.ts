import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  batchSpace,
  batchTime,
  composeStageDetail,
  emptyClasses,
  ESTIMATE_PIPELINE,
  factorFor,
  fileSize,
  freshSegmentPrepCost,
  priorAssembleStage,
  priorAudioStage,
  priorComposeStage,
  priorFinalizeStage,
  priorOverlaysStage,
  priorPrepareStage,
  priorStages,
  remainingSeconds,
  smooth,
  volumeNeeds,
  type BatchWorkload,
  type Environment,
  type MachineInfo,
  type PerfRecord,
  type SpaceItem
} from '../src/shared/estimate'

const env: Environment = { cpu: 'cpu1', gpu: 'gpu1', ffmpeg: 'ff1' }
const machine: MachineInfo = { cores: 16, segmentWorkers: 4, threadsPerSegment: 4, composeThreads: 16 }

function workload(patch: Partial<BatchWorkload> = {}): BatchWorkload {
  const fresh = emptyClasses()
  fresh.video = { count: 100, outMpf: 100 * 60 * 0.92, srcMpf: 100 * 60 * 2.07 }
  fresh.image = { count: 200, outMpf: 200 * 30 * 0.92, srcMpf: 200 * 12 }
  const all = { video: fresh.video.outMpf, gif: 0, image: fresh.image.outMpf, imagePipe: 0, black: 0, join: 0 }
  return {
    label: 'Video',
    W: 1920,
    H: 1080,
    fps: 30,
    outFrames: 9000,
    montageFrames: 9000,
    format: 'mp4-h264',
    container: 'mp4',
    video: 'h264',
    audioCodec: 'aac',
    quality: 'standard',
    segEncoder: 'x264',
    finalEncoder: 'x264',
    scenes: 1,
    multiScene: false,
    panels: 2,
    streams: 2,
    segments: { total: 300, cached: 0, shared: 0, fresh, blurred: 0, filtered: 0, codecs: { h264: fresh.video.srcMpf }, allMpf: all },
    lanes: { files: 2, entries: 300, mpfByKind: all, maxSegments: 150, maxMpf: (all.video + all.image) / 2 },
    compose: { composites: 1, cached: 0, layoutMpf: 9000 * 2.07, inMpf: 9000 * 2.07, encodeMpf: 9000 * 2.07, panelFrames: 9000 * 2, passes: 1 },
    final: 'single',
    joinedMpf: 0,
    overlays: { layers: 0, moving: 0, textImages: 0, mpf: 0 },
    audio: { mode: 'tracks', inputs: 1, events: 1, partials: 0, sums: 0, trackSeconds: 300 },
    ...patch
  }
}

const rec = (key: string, prior: number, actual: number, patch: Partial<PerfRecord> = {}): PerfRecord => ({
  at: Date.now(),
  ...env,
  pipeline: ESTIMATE_PIPELINE,
  source: 'export',
  key,
  prior,
  actual,
  ...patch
})

test('no measurements: built-in rates with a wide range, labelled rough', () => {
  const f = factorFor([], env, 'prepare|x264', 100, false)
  assert.equal(f.basis, 'rough')
  assert.equal(f.low, 0.5)
  assert.equal(f.high, 2)
})

test('matching exports correct the estimate and narrow the range', () => {
  const records = [1.9, 2, 2.1, 2, 1.95].map((r) => rec('prepare|x264', 100, 100 * r))
  const f = factorFor(records, env, 'prepare|x264', 100, false)
  assert.equal(f.basis, 'similar')
  assert.ok(Math.abs(f.mid - 2) < 0.06)
  assert.ok(f.low <= f.mid * 0.85 + 1e-9 && f.high >= f.mid * 1.15 - 1e-9, 'never narrower than ±15%')
  assert.ok(f.high / f.low < 1.5)
})

test('measurements of much smaller jobs correct the rates but are not called similar', () => {
  const tiny = [1, 1.1, 0.9].map((r) => rec('compose|h264|nvenc', 1.5, 1.5 * r * 0.6))
  const f = factorFor(tiny, env, 'compose|h264|nvenc', 60, true)
  assert.equal(f.basis, 'rough')
  assert.ok(f.mid < 1)
  assert.ok(f.high / f.low >= 1.7 / 0.6 - 0.01)
  assert.equal(factorFor(tiny, env, 'compose|h264|nvenc', 3, true).basis, 'similar')
})

test('a short sample of this export counts despite its size, with a wider range', () => {
  const sample = [rec('compose|h264|nvenc', 1.5, 1.5 * 1.4, { source: 'sample' })]
  const f = factorFor(sample, env, 'compose|h264|nvenc', 60, true)
  assert.equal(f.basis, 'sample')
  assert.ok(Math.abs(f.mid - 1.4) < 1e-9)
  assert.ok(f.high / f.mid >= 1.35 * 1.2 - 1e-9)
  // Tiny earlier exports are set aside when a sample exists for the same stage.
  const mixed = [...sample, rec('compose|h264|nvenc', 1.5, 1.5 * 0.5)]
  assert.ok(Math.abs(factorFor(mixed, env, 'compose|h264|nvenc', 60, true).mid - 1.4) < 1e-9)
  // A like-sized export outranks the sample's basis.
  assert.equal(factorFor([...sample, rec('compose|h264|nvenc', 50, 60)], env, 'compose|h264|nvenc', 60, true).basis, 'similar')
})

test('changed hardware or software lowers confidence; another CPU is ignored', () => {
  const gpuChanged = [rec('compose|h264|nvenc', 50, 100, { gpu: 'gpu2' })]
  const f = factorFor(gpuChanged, env, 'compose|h264|nvenc', 50, true)
  assert.equal(f.basis, 'older')
  assert.ok(f.high / f.low > 1.6)
  // A CPU-only stage doesn't depend on the graphics driver.
  const cpuStage = factorFor([rec('prepare|x264', 50, 100, { gpu: 'gpu2' })], env, 'prepare|x264', 50, false)
  assert.notEqual(cpuStage.basis, 'older')
  const otherCpu = factorFor([rec('prepare|x264', 50, 100, { cpu: 'other' })], env, 'prepare|x264', 50, false)
  assert.equal(otherCpu.basis, 'rough')
  const oldPipeline = factorFor([rec('prepare|x264', 50, 100, { pipeline: ESTIMATE_PIPELINE - 1 })], env, 'prepare|x264', 50, false)
  assert.equal(oldPipeline.basis, 'older')
})

test('a hardware segment encoder does not make the CPU part of preparation free', () => {
  const cpu = priorStages(workload(), machine).find((s) => s.stage === 'prepare')!.seconds
  const hw = priorStages(workload({ segEncoder: 'nvenc' }), machine).find((s) => s.stage === 'prepare')!.seconds
  assert.ok(hw < cpu, 'the encoder work moves to the GPU')
  // Decoding and framing still run on the CPU: preparation never drops below that share.
  const decodeOnly = priorStages(workload({ segEncoder: 'nvenc', segments: { ...workload().segments, codecs: { hevc: workload().segments.fresh.video.srcMpf } } }), machine)
  assert.ok(decodeOnly.find((s) => s.stage === 'prepare')!.seconds > hw, 'a slower source codec costs more even with a hardware encoder')
})

test('reused clips and scenes cost no preparation or composition time', () => {
  const w = workload()
  const cached = workload({
    segments: { ...w.segments, cached: 300, fresh: emptyClasses(), codecs: {} },
    multiScene: true,
    scenes: 4,
    final: 'copy',
    compose: { composites: 4, cached: 4, layoutMpf: 0, inMpf: 0, encodeMpf: 0, panelFrames: 0, passes: 0 },
    lanes: { ...w.lanes, files: 0 }
  })
  const stages = priorStages(cached, machine)
  assert.equal(stages.find((s) => s.stage === 'prepare')!.seconds, 0)
  assert.equal(stages.find((s) => s.stage === 'compose')!.seconds, 0)
  assert.ok(stages.find((s) => s.stage === 'finalize')!.seconds > 0, 'joining and checking still take time')
})

test('more panels means more composition work, and the GPU encoder is not always the limit', () => {
  const few = priorStages(workload({ panels: 2 }), machine).find((s) => s.stage === 'compose')!
  const many = priorStages(workload({ panels: 16, compose: { ...workload().compose, panelFrames: 9000 * 16 } }), machine).find((s) => s.stage === 'compose')!
  assert.ok(many.seconds > few.seconds)
  const gpu = priorStages(workload({ finalEncoder: 'nvenc' }), machine).find((s) => s.stage === 'compose')!
  assert.notEqual(gpu.split?.bound, 'gpu', 'laying out the picture on the CPU sets the pace for a fast GPU encoder')
})

test('effects cost time where they run: filters and transitions in preparation, presets in overlays, blends and composition filters in composing', () => {
  const at = (w: BatchWorkload, stage: string): number => priorStages(w, machine).find((s) => s.stage === stage)!.seconds
  const base = workload()
  const filterMpf = 100 * 60 * 0.92
  // A heavy look (sharpen) costs more than a simple one on the same clips.
  const simple = workload({ segments: { ...base.segments, filtered: 100, filterMpf } })
  const heavy = workload({ segments: { ...base.segments, filtered: 100, filterMpf: filterMpf * 2.5 } })
  assert.ok(at(heavy, 'prepare') > at(simple, 'prepare') && at(simple, 'prepare') > at(base, 'prepare'))
  // Mask generation runs on one thread: a lot of it sets the length of preparation by itself.
  const masks = workload({ segments: { ...base.segments, shapedMpf: 500, maskMpf: 5000 } })
  assert.ok(at(masks, 'prepare') >= 5000 * 0.064 - 1e-9)
  // Preset loops still to draw make the overlays stage longer; drawn ones (cached) don't.
  const overlays = { layers: 3, moving: 0, textImages: 0, mpf: 2000 }
  const toDraw = workload({ overlays: { ...overlays, presetMpf: 750 } })
  assert.ok(at(toDraw, 'overlays') - at(workload({ overlays }), 'overlays') > 10)
  // Blending layers and many overlay steps cost composing time; so does a whole-picture filter.
  const plain = at(workload({ overlays: { ...overlays, chains: 3 } }), 'compose')
  assert.ok(at(workload({ overlays: { ...overlays, chains: 3, blendMpf: 2000 } }), 'compose') > plain)
  assert.ok(at(workload({ overlays: { ...overlays, chains: 2000 } }), 'compose') > plain)
  assert.ok(at(workload({ compose: { ...base.compose, frameMpf: 9000 * 2.07 * 2.5 } }), 'compose') > at(base, 'compose'))
})

test('file size: ProRes and PCM are predictable, quality-based codecs give a wide range', () => {
  const prores = fileSize(workload({ video: 'prores', audioCodec: 'pcm', container: 'mov', format: 'mov-prores' }), null)
  assert.equal(prores.kind, 'fixed')
  assert.ok(prores.high / prores.low < 1.5)
  // 300 s of 24-bit stereo PCM is exact.
  assert.ok(Math.abs(prores.audioBytes - 300 * 48000 * 2 * 3) < 1)
  const h264 = fileSize(workload(), null)
  assert.equal(h264.kind, 'content')
  assert.ok(h264.high / h264.low > 5, 'no measurements: wide')
  const measured = fileSize(workload(), { mid: 1.2, low: 1.1, high: 1.3, basis: 'similar', count: 5 })
  assert.ok(measured.high / measured.low < h264.high / h264.low)
  assert.ok(measured.videoBytes.high / measured.videoBytes.low >= 1.35 / 0.75 - 0.01, 'content-dependent sizes stay a range')
})

test('disk space: one drive for everything adds up, separate drives are checked separately', () => {
  const w = workload()
  const items = batchSpace(w, fileSize(w, null), null, null)
  const cacheHigh = items.filter((i) => i.role === 'cache').reduce((n, i) => n + i.bytes.high, 0)
  const workHigh = items.filter((i) => i.role === 'work').reduce((n, i) => n + i.bytes.high, 0)
  const outHigh = items.filter((i) => i.role === 'output').reduce((n, i) => n + i.bytes.high, 0)
  const same = volumeNeeds([items], [{ id: 'C', name: 'C:', roles: ['output', 'work', 'cache'], free: 1e12 }], { output: 'C', work: 'C', cache: 'C' })
  assert.equal(same.length, 1)
  assert.ok(Math.abs(same[0].need.high - (cacheHigh + workHigh + outHigh)) < 1)
  assert.equal(same[0].status, 'ready')
  const split = volumeNeeds(
    [items],
    [
      { id: 'C', name: 'C:', roles: ['work', 'cache'], free: 1e12 },
      { id: 'D', name: 'D:', roles: ['output'], free: 1e12 }
    ],
    { output: 'D', work: 'C', cache: 'C' }
  )
  assert.ok(Math.abs(split.find((v) => v.id === 'D')!.need.high - outHigh) < 1)
})

test('disk space across a batch: outputs and cache add up, the work folder peak is the largest video', () => {
  const a: SpaceItem[] = [
    { role: 'cache', label: 'New prepared clips', bytes: { low: 1, mid: 2, high: 3 } },
    { role: 'work', label: 'Panel streams', bytes: { low: 10, mid: 20, high: 30 } },
    { role: 'output', label: 'Finished video', bytes: { low: 100, mid: 200, high: 300 } }
  ]
  const b: SpaceItem[] = [
    { role: 'cache', label: 'New prepared clips', bytes: { low: 1, mid: 1, high: 1 } },
    { role: 'work', label: 'Panel streams', bytes: { low: 5, mid: 40, high: 50 } },
    { role: 'output', label: 'Finished video', bytes: { low: 100, mid: 200, high: 300 } }
  ]
  const [v] = volumeNeeds([a, b], [{ id: 'C', name: 'C:', roles: [], free: 1e12 }], { output: 'C', work: 'C', cache: 'C' })
  assert.equal(v.need.high, 3 + 1 + 50 + 300 + 300)
  assert.equal(v.need.low, 1 + 1 + 10 + 100 + 100)
})

test('space status: insufficient below the minimum, low within the margin, unknown without data', () => {
  const items: SpaceItem[] = [{ role: 'output', label: 'x', bytes: { low: 5e9, mid: 8e9, high: 10e9 } }]
  const at = (free: number | null, reserved = 0): string =>
    volumeNeeds([items], [{ id: 'C', name: 'C:', roles: [], free }], { output: 'C', work: 'C', cache: 'C' }, reserved ? { C: reserved } : {})[0].status
  assert.equal(at(4e9), 'insufficient')
  assert.equal(at(5.3e9), 'insufficient', 'the minimum fits but would leave the drive critically low')
  assert.equal(at(9e9), 'low')
  assert.equal(at(10.5e9), 'low', 'the safety margin applies on top of the high estimate')
  assert.equal(at(12e9), 'ready')
  assert.equal(at(null), 'unknown')
  assert.equal(at(12e9, 8e9), 'insufficient', 'space queued exports will use is not free')
})

test('batch time sums stages; ranges come from the factors', () => {
  const t = batchTime(workload(), machine, [], env)
  assert.ok(t.time.low < t.time.mid && t.time.mid < t.time.high)
  assert.equal(t.stages.length, 6)
})

test('priorStages is the six stage helpers in pipeline order', () => {
  const w = workload()
  const stages = priorStages(w, machine)
  assert.deepEqual(
    stages.map((s) => s.stage),
    ['prepare', 'assemble', 'audio', 'overlays', 'compose', 'finalize']
  )
  assert.equal(stages[0].seconds, priorPrepareStage(w, machine).seconds)
  assert.equal(stages[1].seconds, priorAssembleStage(w).seconds)
  assert.equal(stages[2].seconds, priorAudioStage(w).seconds)
  assert.equal(stages[3].seconds, priorOverlaysStage(w).seconds)
  assert.equal(stages[4].seconds, priorComposeStage(w, machine).seconds)
  assert.equal(stages[5].seconds, priorFinalizeStage(w, machine).seconds)
  assert.equal(stages[4].detail, composeStageDetail(w))
})

test('freshSegmentPrepCost: empty fresh is zero; video decode codecs add CPU', () => {
  const empty = freshSegmentPrepCost(emptyClasses(), {}, false)
  assert.deepEqual(empty, { cpu: 0, gpu: 0, count: 0 })
  const fresh = emptyClasses()
  fresh.video = { count: 2, outMpf: 10, srcMpf: 20 }
  const cpuEnc = freshSegmentPrepCost(fresh, { h264: 20 }, false)
  const hwEnc = freshSegmentPrepCost(fresh, { h264: 20 }, true)
  assert.equal(cpuEnc.count, 2)
  assert.ok(cpuEnc.cpu > hwEnc.cpu, 'x264 segment encode stays on CPU')
  assert.ok(hwEnc.gpu > 0 && cpuEnc.gpu === 0, 'hardware segment encode moves to GPU')
})

test('audio mix mode and assemble/finalize helpers keep stage keys stable', () => {
  const mix = priorAudioStage(workload({ audio: { mode: 'mix', inputs: 2, events: 40, partials: 2, sums: 1, trackSeconds: 0, measure: true } }))
  assert.equal(mix.key, 'audio|aac')
  assert.ok(mix.seconds > priorAudioStage(workload({ audio: { mode: 'none', inputs: 0, events: 0, partials: 0, sums: 0, trackSeconds: 0 } })).seconds)
  assert.match(mix.detail, /sound clip/)
  const zeroLanes = priorAssembleStage({
    ...workload(),
    lanes: { files: 0, entries: 0, mpfByKind: { video: 0, gif: 0, image: 0, imagePipe: 0, black: 0, join: 0 }, maxSegments: 0, maxMpf: 0 }
  })
  assert.equal(zeroLanes.seconds, 0)
  assert.match(zeroLanes.detail, /No panel streams/)
  const finCopy = priorFinalizeStage(workload({ final: 'copy', joinedMpf: 100, picture: 'cached' }), machine)
  assert.match(finCopy.key, /^finalize\|copy\|/)
  assert.match(finCopy.detail, /cached picture/)
  const finParts = priorFinalizeStage(workload({ final: 'reencode', parts: 4, joinedMpf: 50 }), machine)
  assert.ok(finParts.seconds > priorFinalizeStage(workload({ final: 'reencode', parts: 0, joinedMpf: 50 }), machine).seconds)
  assert.match(finParts.detail, /parts are given their sound/)
})

test('remaining time follows measured speed as a stage progresses, and smoothing resists jumps', () => {
  const stages = [
    { stage: 'prepare' as const, mid: 100 },
    { stage: 'compose' as const, mid: 100 }
  ]
  assert.equal(remainingSeconds(stages, 'prepare', 0, 0), 200)
  // Halfway through preparation after 100 s (twice as slow as estimated): the rest takes longer too.
  const slow = remainingSeconds(stages, 'prepare', 0.5, 100)
  assert.ok(slow > 150 && slow < 300)
  const s1 = smooth(100, 200, 1)
  assert.ok(s1 > 99 && s1 < 200, 'moves toward the new value without jumping to it')
  assert.equal(smooth(null, 50, 1), 50)
})
