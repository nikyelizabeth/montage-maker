import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { rateOf } from '../src/main/renderPlan'
import {
  buildRenderPlan,
  capabilityIssues,
  frameBytes,
  HDR_10,
  inputRegion,
  manifestIssues,
  mulSafe,
  pendingUnits,
  planOperations,
  preflight,
  rate,
  runnableOn,
  SDR_8,
  tileFor,
  tileGrid,
  type ResumeManifest,
  type StageInput
} from '../src/shared/vor/plan'
import { OPERATIONS } from '../src/shared/vor/registry'

const fixtures = JSON.parse(readFileSync('docs/benchmarks/parity-fixtures.json', 'utf8')).fixtures as Record<string, unknown>
const stage = (id: string, ops: StageInput['ops'], over: Partial<StageInput> = {}): StageInput => ({ id, kind: 'segment', scene: 0, frames: 30, width: 640, height: 360, ops, ...over })
const FPS = rate(30)
const base = { canvas: { width: 1920, height: 1080 }, rate: FPS, output: SDR_8 }

test('every ARCH-3 parity fixture gives a plan stage that lists its operation and an FFmpeg-native capability', () => {
  const ids = Object.keys(fixtures)
  const plan = buildRenderPlan({ ...base, stages: ids.map((id) => stage(id, [{ id }])) })
  assert.equal(plan.stages.length, ids.length)
  assert.deepEqual(planOperations(plan), [...ids].sort())
  for (const s of plan.stages) {
    assert.deepEqual(s.unregistered, [], s.id)
    assert.equal(s.ops[0].id, s.id)
    assert.ok(runnableOn(s, 'native').includes('ffmpeg'), s.id)
    assert.ok(s.ops[0].backends.length === 4)
  }
  assert.equal(ids.length, OPERATIONS.length)
})

test('building a plan is deterministic and does not modify its input', () => {
  const input = { ...base, stages: [stage('a', [{ id: 'look.sepia', params: { strength: 0.5 } }, { id: 'geometry.crop' }])] }
  const copy = JSON.stringify(input)
  assert.deepEqual(buildRenderPlan(input), buildRenderPlan(input))
  assert.equal(JSON.stringify(input), copy)
})

test('unknown operations are reported, not dropped silently', () => {
  const p = buildRenderPlan({ ...base, stages: [stage('x', [{ id: 'look.nope' }, { id: 'look.invert' }])] })
  assert.deepEqual(p.stages[0].unregistered, ['look.nope'])
  assert.equal(p.stages[0].ops.length, 1)
})

test('stages carry colour and precision properties; HDR stays 10-bit, rate is rational', () => {
  const hdr = HDR_10('pq')
  const p = buildRenderPlan({ ...base, output: hdr, rate: rateOf(29.97), stages: [stage('h', [], { input: { ...hdr, bitDepth: 12 } })] })
  assert.equal(p.stages[0].output.bitDepth, 10)
  assert.equal(p.stages[0].output.transfer, 'pq')
  assert.equal(p.stages[0].output.primaries, 'bt2020')
  assert.equal(p.stages[0].input.bitDepth, 12)
  assert.deepEqual(p.rate, { num: 30000, den: 1001 })
  assert.deepEqual(rateOf(25), { num: 25, den: 1 })
  assert.deepEqual(rateOf(23.976), { num: 24000, den: 1001 })
  assert.equal(SDR_8.chroma, '4:2:0')
})

test('no global resolution ceiling; limits apply per stage capability', () => {
  const p = buildRenderPlan({ ...base, canvas: { width: 65536, height: 65536 }, stages: [stage('big', [{ id: 'look.invert' }], { width: 65536, height: 65536 })] })
  assert.equal(p.stages[0].width, 65536)
  assert.deepEqual(capabilityIssues(p.stages[0], 'ffmpeg', {}), [])
  assert.equal(capabilityIssues(p.stages[0], 'preview-webgl', { maxSide: 16384 }).length, 1)
  assert.equal(capabilityIssues(p.stages[0], 'ffmpeg', { maxBitDepth: 8 }).length, 0)
})

test('size arithmetic is exact beyond 2^31 and refuses to lose precision', () => {
  assert.equal(mulSafe(65536, 65536, 4), 17179869184)
  assert.equal(frameBytes(65536, 65536, { ...SDR_8, chroma: 'rgb', bitDepth: 16 }), 65536 * 65536 * 2 * 3)
  assert.throws(() => mulSafe(2 ** 40, 2 ** 20), RangeError)
  assert.throws(() => mulSafe(-1), RangeError)
})

test('halo and region of interest: neighbourhood ops grow the region, per-pixel ops do not, whole-frame ops read all', () => {
  const sharp = buildRenderPlan({ ...base, stages: [stage('s', [{ id: 'look.contrastSharpen' }], { width: 1000, height: 1000 })] }).stages[0]
  assert.equal(sharp.haloPx, 2)
  assert.deepEqual(inputRegion(sharp, { x: 100, y: 100, w: 50, h: 50 }), { x: 98, y: 98, w: 54, h: 54 })
  assert.deepEqual(inputRegion(sharp, { x: 0, y: 0, w: 50, h: 50 }), { x: 0, y: 0, w: 52, h: 52 })
  const sepia = buildRenderPlan({ ...base, stages: [stage('p', [{ id: 'look.sepia' }], { width: 1000, height: 1000 })] }).stages[0]
  assert.equal(sepia.haloPx, 0)
  assert.deepEqual(inputRegion(sepia, { x: 10, y: 10, w: 5, h: 5 }), { x: 10, y: 10, w: 5, h: 5 })
  const chroma = buildRenderPlan({ ...base, stages: [stage('c', [{ id: 'look.chromatic', params: { strength: 1 } }], { width: 2000, height: 1000 })] }).stages[0]
  assert.equal(chroma.haloPx, 20)
  const whole = OPERATIONS.find((o) => o.outOfCore.class === 'whole-frame-only' || o.outOfCore.class === 'global-statistics')
  if (whole) {
    const w = buildRenderPlan({ ...base, stages: [stage('w', [{ id: whole.id }], { width: 800, height: 600 })] }).stages[0]
    assert.deepEqual(inputRegion(w, { x: 1, y: 1, w: 2, h: 2 }), { x: 0, y: 0, w: 800, h: 600 })
  }
})

test('tiling: grid covers the frame exactly; a tile size is found for a memory budget', () => {
  const grid = tileGrid(1000, 700, { tileW: 512, tileH: 512, overlap: 4 })
  assert.equal(grid.length, 4)
  assert.equal(grid.reduce((n, r) => n + r.w * r.h, 0), 1000 * 700)
  const t = tileFor(32768, 32768, 2, 64 * 1024 * 1024)!
  assert.ok(t.tileW < 32768 && mulSafe(t.tileW + 4, t.tileH + 4, 4) <= 64 * 1024 * 1024)
  assert.equal(tileFor(32768, 32768, 2, 100), null)
  const p = buildRenderPlan({ ...base, stages: [stage('t', [], { tiling: t })] })
  assert.deepEqual(p.stages[0].tiling, t)
})

test('preflight estimates RAM, VRAM and disk, and tiling lowers RAM and VRAM', () => {
  const whole = buildRenderPlan({ ...base, stages: [stage('b', [{ id: 'look.invert' }], { width: 16384, height: 16384, frames: 10 })] })
  const w = preflight({ plan: whole, workers: 2 })
  assert.ok(w.ramBytes > 2 ** 31 && w.vramBytes > 0 && w.diskBytes > 0)
  assert.equal(w.largestStage, 'b')
  const tiled = buildRenderPlan({ ...base, stages: [stage('b', [{ id: 'look.invert' }], { width: 16384, height: 16384, frames: 10, tiling: { tileW: 1024, tileH: 1024, overlap: 0 } })] })
  const t = preflight({ plan: tiled, workers: 2 })
  assert.ok(t.ramBytes < w.ramBytes / 100 && t.vramBytes < w.vramBytes / 100)
  assert.equal(t.diskBytes, w.diskBytes)
})

test('resume manifest: validation and pending units', () => {
  const h = 'a'.repeat(40)
  const m: ResumeManifest = {
    version: 1,
    planHash: h,
    entries: [
      { stage: 's', unit: 'tile', frame: 0, tile: 0, hash: h, bytes: 10 },
      { stage: 's', unit: 'frame', frame: 1, hash: h, bytes: 2 ** 33 }
    ]
  }
  assert.deepEqual(manifestIssues(m), [])
  const want = [
    { stage: 's', unit: 'tile' as const, frame: 0, tile: 0 },
    { stage: 's', unit: 'tile' as const, frame: 0, tile: 1 },
    { stage: 's', unit: 'frame' as const, frame: 1 }
  ]
  assert.deepEqual(pendingUnits(m, h, want), [want[1]])
  assert.equal(pendingUnits(m, 'b'.repeat(40), want).length, 3) // different plan: nothing is reusable
  assert.equal(pendingUnits(null, h, want).length, 3)
  assert.deepEqual(pendingUnits(m, h, want, (e) => e.tile !== 0), [want[0], want[1]]) // content hash check failed for tile 0
  assert.equal(manifestIssues({ ...m, entries: [m.entries[0], m.entries[0]] }).length, 1)
  assert.ok(manifestIssues({ ...m, entries: [{ stage: 's', unit: 'tile', frame: 0, hash: 'zz', bytes: -1 }] }).length >= 3)
})
