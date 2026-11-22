import test from 'node:test'
import assert from 'node:assert/strict'
import { rampSetptsExpr, timeRemap } from '../src/main/segmentGraph'
import { rampOutputAt, rampSourceAt, type SpeedKey } from '../src/shared/montage/speed'

const TB = 1 / 90000
/** Evaluate the FFmpeg setpts expression (subset: if, lt, max, sqrt) for a source time S (seconds); returns output seconds. */
function evalExpr(expr: string, S: number): number {
  const js = expr
    .replace(/\bif\(/g, 'iff(')
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\blt\(/g, 'lt(')
    .replace(/STARTPTS/g, '0')
    .replace(/\bPTS\b/g, String(S / TB))
    .replace(/\bTB\b/g, String(TB))
  const iff = (c: number, a: number, b: number): number => (c ? a : b)
  const lt = (a: number, b: number): number => (a < b ? 1 : 0)
  // eslint-disable-next-line no-new-func
  const pts = new Function('iff', 'lt', `return ${js}`)(iff, lt) as number
  return pts * TB
}

const RAMPS: SpeedKey[][] = [
  [{ t: 0, speed: 1 }, { t: 2, speed: 4 }],
  [{ t: 0.5, speed: 2 }, { t: 1.5, speed: 0.5 }, { t: 3, speed: 0.5 }, { t: 4, speed: 3 }],
  [{ t: 0, speed: 0.25 }, { t: 1, speed: 4 }]
]

test('setpts expression matches the preview ramp mapping (rampOutputAt)', () => {
  for (const ramp of RAMPS) {
    const expr = rampSetptsExpr(ramp)
    const total = rampSourceAt(ramp, 6)
    for (let i = 0; i <= 60; i++) {
      const S = (total * i) / 60
      const diff = Math.abs(evalExpr(expr, S) - rampOutputAt(ramp, S))
      assert.ok(diff < 1e-6, `S=${S}: diff ${diff}`)
    }
  }
})

const clip = (ramp?: SpeedKey[]): never =>
  ({ id: 'c', start: 0, item: { kind: 'video', path: 'a.mp4', naturalDuration: 30 }, ramp }) as never

test('a ramped clip retimes with a ramp expression and keys the cache on the curve', () => {
  const f = timeRemap(clip(RAMPS[0]), 60, 30, 1920)
  assert.match(f, /^setpts='\(.*\)\/TB',$/)
  assert.ok(f.includes('sqrt('))
  assert.notEqual(f, timeRemap(clip(RAMPS[2]), 60, 30, 1920))
})
