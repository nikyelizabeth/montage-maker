/**
 * REVIEW-1.6.17 H1: the clip noise gate filter must run in real FFmpeg (9.0.2 `agate` has no `hold`).
 * Mixes two clip-like chains (the export eventChain shape: aformat → atrim → agate → volume → adelay → amix)
 * and checks a quiet clip below the threshold is pulled down while a loud one passes.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import { DEFAULT_CLIP_GATE, ffmpegGateFilter, simulatePreviewGate } from '../src/shared/montage/clipLoudness'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)
const RATE = 48000

function chain(input: number, gate: boolean, label: string): string {
  return [
    `[${input}:a:0]asetpts=PTS-STARTPTS`,
    `aresample=${RATE}`,
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    `atrim=end_sample=${RATE}`,
    ...(gate ? [ffmpegGateFilter(DEFAULT_CLIP_GATE)] : []),
    'volume=1.000000:precision=float',
    'adelay=delays=0S:all=1'
  ].join(',') + label
}

/** RMS of the second half of a mono-summed f32le render of `graph`. */
function render(src: string, gate: boolean): number {
  const graph = `${chain(0, gate, '[a]')};${chain(1, false, '[b]')};[a][b]amix=inputs=2:normalize=0:duration=longest,pan=mono|c0=c0[out]`
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-f', 'lavfi', '-i', src, '-f', 'lavfi', '-i', `anullsrc=r=${RATE}:cl=stereo:d=1`, '-filter_complex', graph, '-map', '[out]', '-f', 'f32le', '-ac', '1', '-'],
    { maxBuffer: 1 << 24 }
  )
  assert.equal(r.status, 0, r.stderr?.toString())
  const f = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 4))
  const half = f.subarray(Math.floor(f.length / 2))
  let s = 0
  for (const v of half) s += v * v
  return Math.sqrt(s / Math.max(1, half.length))
}

test('real FFmpeg: a gated clip mixes without error; quiet sound is gated, loud passes', { skip: !existsSync(FFMPEG) && 'no ffmpeg binary' }, () => {
  const quiet = `aevalsrc=0.001*sin(2*PI*440*t)|0.001*sin(2*PI*440*t):s=${RATE}:d=1` // ≈ −60 dBFS, below −40
  const loud = `aevalsrc=0.5*sin(2*PI*440*t)|0.5*sin(2*PI*440*t):s=${RATE}:d=1`
  const qOpen = render(quiet, false)
  const qGated = render(quiet, true)
  assert.ok(qOpen > 0)
  assert.ok(qGated < qOpen * 0.2, `quiet clip should be pulled down: ${qGated} vs ${qOpen}`)
  const lOpen = render(loud, false)
  const lGated = render(loud, true)
  assert.ok(lGated > lOpen * 0.8, `loud clip should pass: ${lGated} vs ${lOpen}`)

  // M4: the preview gate (envelope → gain, reference run) agrees with the export on both: quiet is
  // pulled down to about the same range, loud passes. The preview is no longer a compressor.
  const sine = (amp: number): Float32Array => Float32Array.from({ length: RATE }, (_, i) => amp * Math.sin((2 * Math.PI * 440 * i) / RATE))
  const rmsHalf = (f: Float32Array): number => {
    const h = f.subarray(f.length / 2)
    let s = 0
    for (const v of h) s += v * v
    return Math.sqrt(s / h.length)
  }
  const pq = rmsHalf(simulatePreviewGate(sine(0.001), DEFAULT_CLIP_GATE, RATE)) / rmsHalf(sine(0.001))
  const pl = rmsHalf(simulatePreviewGate(sine(0.5), DEFAULT_CLIP_GATE, RATE)) / rmsHalf(sine(0.5))
  const eq = qGated / qOpen
  const el = lGated / lOpen
  assert.ok(pq < 0.2 && pl > 0.95, `preview gate: quiet ×${pq}, loud ×${pl}`)
  const db = (x: number): number => 20 * Math.log10(x)
  assert.ok(Math.abs(db(pq) - db(eq)) < 6, `quiet attenuation preview ${db(pq).toFixed(1)} dB vs export ${db(eq).toFixed(1)} dB`)
  assert.ok(Math.abs(db(pl) - db(el)) < 1, `loud preview ${db(pl).toFixed(2)} dB vs export ${db(el).toFixed(2)} dB`)
})
