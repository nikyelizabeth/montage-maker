// check: oneoff owner=j2k-measure retire-after=never
// FEATURE-jpeg2000-master-export (3514mb) cp3: speed/size of the master step (src/main/jpeg2000Export.ts) on a high-detail
// 1080p25 intermediate (testsrc2 + film-grain noise: a worst case for intra-frame coding; flat montage photos are far smaller).
// Run: node planning/app/checks/j2k-measure.mjs <seconds> <variant>   variant = seq-lossless | seq-vl | mxf-lossless | mxf-vl
import path from 'node:path'
import os from 'node:os'
import { mkdtempSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
await import('../../../test/ts-hooks.mjs')
const { writeJ2kMaster } = await import('../../../src/main/jpeg2000Export.ts')
const { J2K_DEFAULTS } = await import('../../../src/shared/jpeg2000.ts')
const { J2K_INTERMEDIATE_ARGS } = await import('../../../src/main/encoderArgs.ts')

const seconds = Number(process.argv[2] ?? 4)
const variant = process.argv[3] ?? 'seq-lossless'
const fps = 25
const frames = seconds * fps
const ff = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-j2k-measure-'))
try {
  const input = path.join(dir, 'j2k-intermediate.mov')
  const t0 = Date.now()
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=1920x1080:rate=${fps},noise=alls=10:allf=t`, '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
    '-map', '0:v', '-map', '1:a', '-frames:v', String(frames), '-t', String(seconds), '-pix_fmt', 'yuv420p', ...J2K_INTERMEDIATE_ARGS(String(os.cpus().length)), '-c:a', 'pcm_s24le', input], { windowsHide: true })
  const interMs = Date.now() - t0
  const o = { ...J2K_DEFAULTS, wrapper: variant.startsWith('mxf') ? 'mxf' : 'sequence', mode: variant.endsWith('vl') ? 'visually-lossless' : 'lossless' }
  const target = o.wrapper === 'mxf' ? path.join(dir, 'Measure.mxf') : path.join(dir, 'Measure_j2k')
  const work = path.join(dir, 'work')
  mkdirSync(work)
  const t1 = Date.now()
  const bytes = await writeJ2kMaster(input, target, o, { signal: new AbortController().signal, work, seconds, frames, audio: true })
  const ms = Date.now() - t1
  console.log(JSON.stringify({ variant, seconds, frames, size: '1920x1080', depth: o.depth, intermediateMB: +(statSync(input).size / 1e6).toFixed(1), intermediateMs: interMs, masterMs: ms, fps: +(frames / (ms / 1000)).toFixed(2), MB: +(bytes / 1e6).toFixed(1), MBperFrame: +(bytes / 1e6 / frames).toFixed(2), cpus: os.cpus().length, cpu: os.cpus()[0].model }))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
