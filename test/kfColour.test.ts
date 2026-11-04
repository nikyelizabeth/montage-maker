// KP: a keyed clip must not shift colours. The keyed chain used to go yuv -> rgba -> yuv (two lossy swscale
// conversions, about 3 levels darker than an un-keyed clip); it now stays in yuv420p / yuva420p.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { visualChain } from '../src/shared/montage/kfVisual'
import type { KeyframeMap } from '../src/shared/montage/keyframes'

const W = 64
const H = 36
const FPS = 25
const lin = { k: 'linear' as const }

/** Centre pixel (rgb24) of a yuv420p picture of colour `c` through `chain`, then the export's yuv420p, decoded as a viewer would. */
function centre(c: string, chain: string, transparent = false): number[] {
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-f', 'lavfi', '-i', `color=c=${c}:s=${W}x${H}:r=${FPS}:d=1`, '-filter_complex', `[0:v]format=yuv420p,${chain}setsar=1,format=${transparent ? 'yuva420p,format=yuv420p' : 'yuv420p'},format=rgb24[v]`, '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'],
    { maxBuffer: 1 << 24 }
  )
  assert.equal(r.status, 0, String(r.stderr))
  const o = (Math.floor(H / 2) * W + Math.floor(W / 2)) * 3
  return [r.stdout[o], r.stdout[o + 1], r.stdout[o + 2]]
}

test('opacity blends like the Preview (rgb mix of picture and cell colour)', () => {
  const bg = centre('0x2a6f4f', '') // the cell colour as the export itself stores it (yuv420p round trip)
  for (const c of ['0x12ea78', '0xc83c28', '0x2060e0']) {
    const plain = centre(c, '')
    for (const op of [0.25, 0.5, 0.98]) {
      const kf: KeyframeMap = { opacity: [{ t: 0, v: op, e: lin }, { t: 1, v: op, e: lin }] }
      const got = centre(c, visualChain(kf, W, H, FPS, '#2a6f4f'))
      const want = plain.map((v, i) => v * op + bg[i] * (1 - op))
      const d = Math.max(...got.map((v, i) => Math.abs(v - want[i])))
      assert.ok(d <= 2.5, `${c} opacity ${op}: want ${want.map(Math.round)} got ${got} (max diff ${d})`)
    }
  }
})

test('keyed chain keeps colours (compared with the plain chain)', () => {
  const cases: [string, KeyframeMap][] = [
    ['x key', { x: [{ t: 0, v: 0, e: lin }, { t: 1, v: 0, e: lin }] }],
    ['opacity key', { opacity: [{ t: 0, v: 1, e: lin }, { t: 1, v: 1, e: lin }] }],
    ['crop key', { cropW: [{ t: 0, v: 1, e: lin }, { t: 1, v: 1, e: lin }] }]
  ]
  for (const c of ['0x12ea78', '0xc83c28', '0x808080', '0x2060e0', '0xf0f0f0', '0x101010']) {
    const plain = centre(c, '')
    for (const [name, kf] of cases) {
      for (const transparent of [false, true]) {
        const got = centre(c, visualChain(kf, W, H, FPS, '#2a6f4f', transparent), transparent)
        const d = Math.max(...got.map((v, i) => Math.abs(v - plain[i])))
        assert.ok(d <= 1, `${c} ${name}${transparent ? ' (transparent)' : ''}: plain ${plain} keyed ${got} (max diff ${d})`)
      }
    }
  }
})
