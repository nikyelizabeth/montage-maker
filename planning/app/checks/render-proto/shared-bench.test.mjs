// PERF-export-shared-compose-deliverables (3514nb) cp4 re-measure. NOT shipped.
// Run: node --import ./test/ts-hooks.mjs --test planning/app/checks/render-proto/shared-bench.test.mjs
// Same synthetic loop-heavy 16-panel 1080p scene as graph-bench (row E), but every FFmpeg argument list comes from the
// PRODUCT code: src/main/sharedOutputs.ts (split + per-output filter + encoder + mix copy), the export's own x264 args
// (formatEncodeArgs, standard quality) and shared/estimate.ts variantFilter (main, 720p, 9:16 crop, 360p).
// Shared (one compose) vs separate (one compose per version), decoded-frame MD5 per version, wall / CPU / peak RSS,
// and the memory guard's estimate next to the measured RSS. Results: planning/reports/shared-compose-bench.{json,md}.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { FF, ff, rounds, videoMd5, audioMd5 } from './proto-lib.mjs'
import { containerArgs, formatEncodeArgs } from '../../../../src/main/encoderArgs'
import { sharedOutputArgs } from '../../../../src/main/sharedOutputs'
import { sharedMemMB, variantFilter } from '../../../../src/shared/estimate'
import { EXPORT_FORMATS } from '../../../../src/shared/exportFormats'
import { CPU_ENCODER } from '../../../../src/shared/perf'

const SECONDS = Number(process.env.RP_SECONDS || 10)
const ROUNDS = Number(process.env.RP_ROUNDS || 2)
const FPS = 30
const W = 1920, H = 1080, CW = 480, CH = 270, N = 16
const THREADS = Math.min(16, os.cpus().length)
const tmp = path.join(os.tmpdir(), `mm-shared-bench-${process.pid}`)
const P = (f) => path.join(tmp, f)
const pos = Array.from({ length: N }, (_, i) => [(i % 4) * CW, Math.floor(i / 4) * CH])
const layout = pos.map(([x, y]) => `${x}_${y}`).join('|')
const graph = `${Array.from({ length: N }, (_, i) => `[${i}:v]`).join('')}xstack=inputs=${N}:layout=${layout},format=yuv420p[v]`
const fmt = EXPORT_FORMATS.find((f) => f.id === 'mp4-h264')
const enc = formatEncodeArgs(fmt, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: THREADS }, false, null)
const VERSIONS = [
  ['main', { kind: 'main' }],
  ['720p', { kind: 'scale', height: 720 }],
  ['vertical-9x16', { kind: 'vertical' }],
  ['360p', { kind: 'scale', height: 360 }]
]

test('shared compose re-measure with product arguments', { timeout: 1_500_000 }, async () => {
  assert.ok(FF, 'self-built ffmpeg (vendor/ffmpeg) is needed')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  const R = { seconds: SECONDS, fps: FPS, size: `${W}x${H}`, panels: N, threads: THREADS, cpus: os.cpus().length, cpu: os.cpus()[0]?.model, freeMemMB: Math.round(os.freemem() / 1048576), rounds: ROUNDS, at: new Date().toISOString(), rows: {}, exact: {} }
  try {
    const X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']
    const srcs = ['testsrc2', 'mandelbrot', 'smptehdbars', 'rgbtestsrc'].map((g, i) => {
      const f = P(`src${i}.mp4`)
      ff(['-f', 'lavfi', '-i', `${g}=size=960x540:rate=30,format=yuv420p,noise=alls=6:allf=t`, '-t', '4', ...X264, f])
      return f
    })
    const lanes = Array.from({ length: N }, (_, i) => {
      const a = P(`seg${i}a.mp4`), b = P(`seg${i}b.mp4`)
      for (const [src, inS, f] of [[srcs[i % 4], (i % 3) * 0.5, a], [srcs[(i + 1) % 4], 1 + (i % 2) * 0.5, b]]) {
        ff(['-ss', String(inS), '-i', src, '-vf', `scale=${CW}:${CH},setsar=1`, '-frames:v', String(FPS), '-r', String(FPS), ...X264, '-an', '-video_track_timescale', '90000', f])
      }
      const list = P(`lane${i}.txt`)
      writeFileSync(list, Array.from({ length: SECONDS }, (_, k) => `file '${(k % 2 ? b : a).replace(/\\/g, '/')}'`).join('\n'))
      const f = P(`lane${i}.mp4`)
      ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', f])
      return f
    })
    const audio = P('mix.m4a')
    ff(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', String(SECONDS), '-ac', '2', '-c:a', 'aac', '-b:a', '192k', audio])
    const opts = { fps: FPS, duration: SECONDS.toFixed(6), audioInput: N, container: containerArgs(fmt) }
    const run = (outs) => {
      const r = sharedOutputArgs(graph, outs.map((o) => ({ ...o, enc })), opts)
      return ff([...r.pre, ...lanes.flatMap((f) => ['-i', f]), '-i', audio, '-filter_complex', r.graph, ...r.outputs])
    }
    R.rows.separate_4 = await rounds(ROUNDS, () => {
      let ms = 0, cpuS = 0, maxRssMB = 0
      for (const [n, v] of VERSIONS) {
        const r = run([{ out: P(`sep_${n}.mp4`), filter: variantFilter(v, W, H) }])
        ms += r.ms; cpuS += r.cpuS; maxRssMB = Math.max(maxRssMB, r.maxRssMB)
      }
      return { ms: Math.round(ms), cpuS: +cpuS.toFixed(2), maxRssMB }
    })
    R.rows.shared_4 = await rounds(ROUNDS, () => run(VERSIONS.map(([n, v]) => ({ out: P(`one_${n}.mp4`), filter: variantFilter(v, W, H) }))))
    R.guardMB = { one: sharedMemMB(1, W * H), four: sharedMemMB(4, W * H) }
    for (const [n] of VERSIONS) {
      R.exact[n] = videoMd5(P(`one_${n}.mp4`)) === videoMd5(P(`sep_${n}.mp4`)) && audioMd5(P(`one_${n}.mp4`)) === audioMd5(P(`sep_${n}.mp4`))
      assert.ok(R.exact[n], `${n}: shared output equals its separate export`)
    }
    const s = R.rows.separate_4, o = R.rows.shared_4
    const md = [
      `# Shared compose re-measure (3514nb, ${R.at})`,
      '',
      `Product arguments (src/main/sharedOutputs.ts, export x264 standard, variantFilter). Synthetic loop-heavy ${N}-panel ${R.size} scene, ${SECONDS} s at ${FPS} fps, ${THREADS} encoder threads, ${R.cpu} (${R.cpus} logical), free memory at start ${R.freeMemMB} MB. ${ROUNDS} rounds, median wall. NOT a quiet PC run: indicative.`,
      '',
      '| Row | Wall ms (runs) | CPU s | Peak RSS MB |',
      '|---|---|---|---|',
      ...Object.entries(R.rows).map(([k, r]) => `| ${k} | ${r.ms} (${(r.runsMs ?? [r.ms]).join(', ')}) | ${r.cpuS ?? ''} | ${r.maxRssMB ?? ''} |`),
      '',
      `Shared vs separate: wall ${(((o.ms - s.ms) / s.ms) * 100).toFixed(0)} %, CPU ${s.cpuS ? (((o.cpuS - s.cpuS) / s.cpuS) * 100).toFixed(0) : '?'} %. Memory guard estimate: 1 output ${R.guardMB.one} MB, 4 outputs ${R.guardMB.four} MB (measured peak RSS above).`,
      '',
      '## Decoded MD5 (video + audio), shared vs separate',
      '',
      ...Object.entries(R.exact).map(([k, v]) => `- ${k}: ${v}`)
    ].join('\n')
    writeFileSync(path.join('planning', 'reports', 'shared-compose-bench.json'), JSON.stringify(R, null, 2))
    writeFileSync(path.join('planning', 'reports', 'shared-compose-bench.md'), md + '\n')
    console.log(md)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
