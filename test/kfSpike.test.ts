// Preview/export agreement (1.6.3 QA gap): the Preview's sampler (`visualAt`) equals the export's expression (`kfExpr`)
// for scale, rotation and crop at many times, and `remapTime` (Preview) equals the export's frame mapping.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kfExpr } from '../src/shared/montage/kfExpr'
import { visualAt } from '../src/shared/montage/kfVisual'
import type { Easing, Keyframe, KeyframeMap } from '../src/shared/montage/keyframes'
import { remapTime } from '../src/shared/montage/speed'

function evalExpr(expr: string, t: number): number {
  const js = expr.replace(/\bif\(/g, 'iff(')
  return new Function('t', 'iff', 'lt', `return ${js}`)(t, (c: boolean, a: number, b: number) => (c ? a : b), (a: number, b: number) => a < b) as number
}

const keys = (e: Easing, vs: readonly number[]): Keyframe[] => vs.map((v, i) => ({ t: i * 0.9, v, e }))
const EASINGS: Easing[] = [{ k: 'linear' }, { k: 'in' }, { k: 'out' }, { k: 'inOut' }, { k: 'hold' }, { k: 'bezier', b: [0.25, 0.1, 0.25, 1] }]
const PROPS = {
  scale: [0.5, 1.5, 0.8, 1],
  rotation: [0, 45, -30, 90],
  cropX: [0, 0.2, 0.1, 0.3],
  cropY: [0.1, 0, 0.2, 0],
  cropW: [1, 0.6, 0.8, 0.5],
  cropH: [1, 0.7, 0.9, 0.6]
} as const

test('visualAt equals kfExpr for scale, rotation and crop at many times, for every easing', () => {
  for (const e of EASINGS) {
    const kf: KeyframeMap = {}
    for (const [p, vs] of Object.entries(PROPS)) kf[p as keyof typeof PROPS] = keys(e, vs)
    for (const [p, vs] of Object.entries(PROPS)) {
      const range = Math.max(...vs) - Math.min(...vs)
      // Bezier segments are flattened into 24 linear pieces in the export (under 1% of the range).
      const tol = e.k === 'bezier' ? 0.01 * range : 1e-4
      const expr = kfExpr(kf[p as keyof typeof PROPS]!)
      for (let i = -3; i <= 40; i++) {
        const t = i * 0.0731
        const want = visualAt(kf, t)[p as keyof typeof PROPS]
        const got = evalExpr(expr, t)
        assert.ok(Math.abs(want - got) <= tol, `${e.k} ${p} t=${t.toFixed(3)}: preview ${want} export ${got}`)
      }
    }
  }
})

test('remapTime equals the export frame mapping (setpts=PTS/speed then fps, or reverse), away from half-frame ties', () => {
  const fps = 30
  const play = 96 // frames; play x speed is a whole number of frames for every preset
  const inPoint = 1
  const natural = 30
  const frameOf = (t: number): number => Math.floor((t - inPoint) * fps)
  for (const speed of [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]) {
    for (let k = 0; k < play; k++) {
      const ks = k * speed
      if (Math.abs(ks - Math.floor(ks) - 0.5) < 1e-9) continue // a tie: the export's rounding picks either neighbour
      // Export: the source frame nearest to k x speed frames in.
      assert.equal(frameOf(remapTime({ speed, in: inPoint }, k, play, fps, natural)), Math.round(ks), `forward speed ${speed} frame ${k}`)
      // Export: `reverse` on the used stretch (play x speed frames), then the same retime.
      const want = play * speed - 1 - Math.round(ks)
      if (want < 0) continue
      assert.equal(frameOf(remapTime({ speed, reverse: true, in: inPoint }, k, play, fps, natural)), want, `reverse speed ${speed} frame ${k}`)
    }
  }
  // Freeze: always the frame at `in`.
  for (const k of [0, 1, 50, 95]) assert.equal(frameOf(remapTime({ freeze: true, in: inPoint }, k, play, fps, natural)), 0)
  // A forward clip longer than its source loops, as the export's loop does.
  // Output frame 31 x 30 + 4 of a 30 s source is source frame 34 (the second pass).
  assert.equal(Math.floor(remapTime({ in: 0 }, 31 * fps + 4, 40 * fps, fps, 30) * fps), 34)
})
