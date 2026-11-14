// check: oneoff owner=k1b-volume-ffmpeg retire-after=never
// K1b: runs the real FFmpeg `volume` envelope built by src/shared/montage/kfExpr.ts on a steady tone and compares the
// measured level per 0.5 s window with the dB curve the Preview uses (sampleKeys). Run: node planning/app/checks/k1b-volume-ffmpeg.mjs
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
await import(pathToFileURL(path.join(process.cwd(), 'test', 'ts-hooks.mjs')).href)
const { volumeEnvelopeFilter } = await import(pathToFileURL(path.join(process.cwd(), 'src/shared/montage/kfExpr.ts')).href)
const { sampleKeys } = await import(pathToFileURL(path.join(process.cwd(), 'src/shared/montage/keyframes.ts')).href)
const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')

const k = (t, v, e = { k: 'linear' }) => ({ t, v, e })
const keys = [k(0.5, 0, { k: 'in' }), k(1.5, -12, { k: 'out' }), k(2.5, 6, { k: 'inOut' }), k(3.5, -6, { k: 'hold' }), k(4.5, 0, { k: 'bezier', b: [0.25, 0.1, 0.25, 1] }), k(6, -20)]
const filter = volumeEnvelopeFilter(keys)
const out = []
const worst = { diff: 0, at: 0 }
for (let w = 0; w < 12; w++) {
  const t0 = w * 0.5
  // Level of window [t0, t0+0.5) of the filtered tone (sine amplitude 0.25 -> rms 0.1768).
  const r = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-f', 'lavfi', '-i', 'sine=frequency=1000:sample_rate=48000:duration=6.5', '-af', `${filter},atrim=start=${t0}:end=${t0 + 0.5},astats=metadata=0:reset=0`, '-f', 'null', '-'], { encoding: 'utf8' })
  const m = /Overall[\s\S]*?RMS level dB:\s*(-?[\d.]+|-inf)/.exec(r.stderr)
  if (r.status !== 0 || !m) {
    console.log(JSON.stringify({ error: 'ffmpeg failed', status: r.status, filter, tail: r.stderr.slice(-600) }))
    process.exit(1)
  }
  out.push({ t0, rms: Number(m[1]) })
}
// Reference: the unfiltered tone's RMS in dB.
const ref = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-f', 'lavfi', '-i', 'sine=frequency=1000:sample_rate=48000:duration=6.5', '-af', 'atrim=start=0:end=0.5,astats=metadata=0:reset=0', '-f', 'null', '-'], { encoding: 'utf8' })
const base = Number(/Overall[\s\S]*?RMS level dB:\s*(-?[\d.]+)/.exec(ref.stderr)[1])
const rows = out.map((o) => {
  const mid = o.t0 + 0.25
  const want = sampleKeys(keys, mid, 0)
  const got = o.rms - base
  return { t: mid, want: +want.toFixed(2), got: +got.toFixed(2), diff: +Math.abs(want - got).toFixed(2) }
})
console.log(JSON.stringify({ filterLength: filter.length, rows, maxDiffDb: Math.max(...rows.map((r) => r.diff)) }))
