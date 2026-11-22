import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { rampSetptsExpr } from '../src/main/segmentGraph'
import { rampOutputAt, type SpeedKey } from '../src/shared/montage/speed'

// One real FFmpeg render of the ramp expression (QA-1.8.0 manager note): output frame times must match the model.
const FFMPEG = join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')
const FPS = 30

function frameTimes(ramp: SpeedKey[], seconds: number): number[] {
  const expr = rampSetptsExpr(ramp)
  const r = spawnSync(
    FFMPEG,
    ['-hide_banner', '-nostats', '-f', 'lavfi', '-i', `testsrc=size=64x48:rate=${FPS}:duration=${seconds}`,
      '-vf', `settb=1/90000,setpts='${expr}',showinfo`, '-fps_mode', 'passthrough', '-f', 'null', '-'],
    { encoding: 'utf8' }
  )
  assert.equal(r.status, 0, r.stderr.slice(-400))
  if (process.env.RAMP_DEBUG) console.log(r.stderr.split('\n').filter((l) => /showinfo|rror/.test(l)).slice(0, 6).join('\n'))
  return [...r.stderr.matchAll(/pts_time:([0-9.]+)/g)].map((m) => Number(m[1]))
}

const RAMPS: SpeedKey[][] = [
  [{ t: 0, speed: 1 }, { t: 2, speed: 4 }],
  [{ t: 0.5, speed: 2 }, { t: 1.5, speed: 0.5 }, { t: 3, speed: 0.5 }, { t: 4, speed: 3 }]
]

for (const [i, ramp] of RAMPS.entries()) {
  test(`real FFmpeg ramp render ${i}: frame count and output times match the model`, { skip: !existsSync(FFMPEG) }, () => {
    const seconds = 4
    const times = frameTimes(ramp, seconds)
    assert.equal(times.length, seconds * FPS, 'no frame dropped or duplicated')
    assert.ok(times.length > 3, JSON.stringify(times.slice(0, 5)))
    for (let k = 0; k < times.length; k++) {
      const want = rampOutputAt(ramp, k / FPS)
      assert.ok(Math.abs(times[k] - want) < 2e-3, `frame ${k}: got ${times[k]} want ${want}`)
    }
  })
}
