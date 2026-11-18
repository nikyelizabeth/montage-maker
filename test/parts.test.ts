import assert from 'node:assert/strict'
import test from 'node:test'
import { isPartStart, keyframeExpr, MAX_PARTS, partSamples, partsProblem, partSpans, partSuffix, partTime } from '../src/shared/parts'
import { exportRange, exportSuffixes, splitCount, type ExportRequest } from '../src/shared/exportFormats'
import { partKeyframeFactor } from '../src/shared/estimate'
import { fpsToRational } from '../src/shared/music/timebase'

/** Evaluates a `-force_key_frames expr:` string the way FFmpeg does, for frame `n`. */
function evalExpr(expr: string, n: number): boolean {
  const body = expr.replace(/^expr:/, '').replace(/\bif\(/g, 'iff(')
  const fn = new Function('n', 'iff', 'lt', 'not', 'mod', `return ${body}`)
  const mod = (a: number, b: number): number => a - Math.floor(a / b) * b
  return !!fn(n, (c: number, a: number, b: number) => (c ? a : b), (a: number, b: number) => (a < b ? 1 : 0), (a: number) => (a ? 0 : 1), mod)
}

const CASES: [number, number][] = [
  [300, 2],
  [301, 3],
  [899, 10],
  [1799, 4], // 60.0 s at 29.97 fps, rounded
  [10, 10],
  [11, 10],
  [7, 1],
  [100003, 7]
]

test('parts cover the range exactly once and differ by at most one frame', () => {
  for (const [frames, count] of CASES) {
    for (const start of [0, 123]) {
      const spans = partSpans(start, start + frames, count)
      assert.equal(spans.length, count)
      assert.equal(spans[0].f0, start)
      assert.equal(spans[count - 1].f1, start + frames)
      for (let k = 1; k < count; k++) assert.equal(spans[k].f0, spans[k - 1].f1, 'no gap or overlap')
      const lens = spans.map((p) => p.f1 - p.f0)
      assert.ok(Math.min(...lens) >= 1, 'no empty part')
      assert.ok(Math.max(...lens) - Math.min(...lens) <= 1, `${frames}/${count}: ${Math.min(...lens)}..${Math.max(...lens)}`)
      assert.equal(lens.reduce((a, b) => a + b, 0), frames)
    }
  }
})

test('the keyframe expression marks exactly the first frame of every part, also when resumed later', () => {
  for (const [frames, count] of CASES.filter(([f]) => f < 20000)) {
    const spans = partSpans(0, frames, count)
    const starts = new Set(spans.map((p) => p.f0))
    for (let m = 0; m < frames; m++) assert.equal(isPartStart(m, frames, count), starts.has(m), `${frames}/${count} frame ${m}`)
    // Resumed at part k: the encoder's frame 0 is frame spans[k].f0 of the split.
    for (const k of [0, Math.floor(count / 2), count - 1]) {
      const expr = keyframeExpr(frames, count, spans[k].f0)
      for (let n = 0; spans[k].f0 + n < frames; n++) assert.equal(evalExpr(expr, n), starts.has(spans[k].f0 + n), `${expr} n=${n}`)
    }
  }
})

test('sound is cut at sample-exact boundaries, contiguous across parts (29.97 and 30 fps)', () => {
  for (const fps of [29.97, 30, 24, 25, 60]) {
    const frames = Math.round(61.3 * fps)
    for (const count of [3, 7, 10]) {
      const from = 17
      const spans = partSpans(from, from + frames, count)
      const samples = spans.map((p) => partSamples(p.f0, p.f1, from, fps, 48000))
      assert.equal(samples[0].s0, 0)
      for (let k = 1; k < count; k++) assert.equal(samples[k].s0, samples[k - 1].s1, 'no sample lost or repeated')
      // The exact rational rate (29.97 = 30000/1001), not the float: the float drifts by whole samples on long projects.
      const r = fpsToRational(fps)!
      assert.equal(samples[count - 1].s1, Math.round((frames * 48000 * r.den) / r.num))
      // Each part's sound is its picture's length to within half a sample at each end.
      for (let k = 0; k < count; k++) {
        const want = ((spans[k].f1 - spans[k].f0) * 48000 * r.den) / r.num
        assert.ok(Math.abs(samples[k].s1 - samples[k].s0 - want) <= 1, `${fps} fps part ${k}`)
      }
    }
  }
})

test('counts that would leave empty parts are refused', () => {
  assert.equal(partsProblem(4, 100), null)
  assert.equal(partsProblem(100, 100), null)
  assert.match(partsProblem(101, 100)!, /no frames/)
  assert.match(partsProblem(0, 100)!, /whole number/)
  assert.match(partsProblem(-2, 100)!, /whole number/)
  assert.match(partsProblem(2.5, 100)!, /whole number/)
  assert.match(partsProblem(NaN, 100)!, /whole number/)
  assert.match(partsProblem(MAX_PARTS + 1, 1e7)!, /At most/)
  assert.match(partsProblem(2, 0)!, /empty/)
})

test('names, times and the request helpers', () => {
  assert.equal(partSuffix(0, 10), '_part_001_of_010')
  assert.equal(partSuffix(9, 10), '_part_010_of_010')
  assert.equal(partSuffix(41, 1500), '_part_0042_of_1500')
  assert.equal(partTime(3725.5), '1:02:05.500')
  assert.equal(partTime(5.25), '0:05.250')
  const req: ExportRequest = { scope: 'range', range: { start: 2, end: 8 }, name: 'x', collision: 'number', split: { mode: 'equal', count: 3, over: 'all' } }
  assert.equal(splitCount(req), 3)
  assert.equal(exportRange(req), undefined)
  assert.deepEqual(exportRange({ ...req, split: { ...req.split!, over: 'range' } }), { start: 2, end: 8 })
  assert.deepEqual(exportSuffixes(req, 1), ['_part_001_of_003', '_part_002_of_003', '_part_003_of_003'])
  assert.equal(splitCount({ ...req, split: { ...req.split!, mode: 'single' } }), 0)
  assert.deepEqual(exportSuffixes({ ...req, split: undefined }, 1), [''])
})

test('forced keyframes beyond the usual spacing grow the size estimate; few parts barely change it', () => {
  const one = partKeyframeFactor({ parts: undefined, outFrames: 930, video: 'h264' })
  assert.deepEqual(one, { low: 1, mid: 1, high: 1 })
  assert.deepEqual(partKeyframeFactor({ parts: 200, outFrames: 930, video: 'prores' }), { low: 1, mid: 1, high: 1 })
  // 200 parts of 930 frames: measured 25.0 MB against 16.7 MB for 7 parts (x1.50)
  const many = partKeyframeFactor({ parts: 200, outFrames: 930, video: 'h264' })
  assert.ok(many.low < 1.5 && many.high > 1.5 && Math.abs(many.mid - 1.5) < 0.05)
  const few = partKeyframeFactor({ parts: 7, outFrames: 930, video: 'h264' })
  assert.ok(few.mid < 1.01)
  assert.equal(partKeyframeFactor({ parts: 4, outFrames: 1000, video: 'h264' }).mid, 1)
})
