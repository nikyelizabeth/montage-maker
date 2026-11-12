// ARCH-render-graph-and-planner prototype benchmark. PROTOTYPE ONLY: not shipped, no project format, no export change.
// Run: node --import ./test/ts-hooks.mjs --test planning/app/checks/render-proto/graph-bench.test.mjs
// A synthetic loop-heavy 16-panel 1080p scene (4 noisy 540p sources, 2 one-second loop segments per panel, alternating,
// like the render cache's per-clip segments) is exported the way src/main/render.ts does today (single scene: lane files
// -> one ffmpeg: xstack + libx264 veryfast crf + pre-rendered audio copied) and the graph alternatives are timed against it:
//   B  compose and encode split by a raw-frame pipe (the codec-neutral "finished frames" interface)
//   C  compose once to a lossless master, encode deliverables from it (quality change reuses the master)
//   D  audio-only edit: remux the cached video stream with the new mix
//   E  four deliverables (1080p, 720p small, 9:16 crop, captioned) from one compose vs four separate exports
//   F  one panel changed: overlay the new panel on the master vs recompose all 16 lanes
// Every graph output is compared with today's output by decoded-frame MD5. Results: planning/reports/render-proto-results.{json,md}.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { FF, ff, ffPipe, mb, rounds, videoMd5, audioMd5 } from './proto-lib.mjs'

const SECONDS = Number(process.env.RP_SECONDS || 20)
const ROUNDS = Number(process.env.RP_ROUNDS || 2)
const FPS = 30
const W = 1920, H = 1080, CW = 480, CH = 270, N = 16
const THREADS = String(Math.min(16, os.cpus().length))
const tmp = path.join(os.tmpdir(), `mm-render-proto-${process.pid}`)
const P = (f) => path.join(tmp, f)

const X264 = (crf) => ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-threads', THREADS]
const LOSSLESS_X264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'yuv420p', '-threads', THREADS]
const LOSSLESS_FFV1 = ['-c:v', 'ffv1', '-level', '3', '-slices', '16', '-threads', THREADS]
const pos = Array.from({ length: N }, (_, i) => [(i % 4) * CW, Math.floor(i / 4) * CH])
const layout = pos.map(([x, y]) => `${x}_${y}`).join('|')
const laneInputs = (lanes) => lanes.flatMap((f) => ['-i', f])
const grid = (n = N, tail = '[v]') => `${Array.from({ length: n }, (_, i) => `[${i}:v]`).join('')}xstack=inputs=${n}:layout=${layout},format=yuv420p${tail}`
const T = ['-frames:v', String(SECONDS * FPS)]

test('render graph prototype: today vs graph alternatives', { timeout: 1_500_000 }, async () => {
  assert.ok(FF, 'self-built ffmpeg (vendor/ffmpeg) is needed')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  const R = { seconds: SECONDS, fps: FPS, size: `${W}x${H}`, panels: N, threads: +THREADS, cpus: os.cpus().length, cpu: os.cpus()[0]?.model, rounds: ROUNDS, ffmpeg: FF, at: new Date().toISOString(), rows: {}, exact: {} }
  try {
    // ---- setup: sources, cached segments (2 per panel), lane files, pre-rendered mixes ----
    const srcs = ['testsrc2', 'mandelbrot', 'smptehdbars', 'rgbtestsrc'].map((g, i) => {
      const f = P(`src${i}.mp4`)
      ff(['-f', 'lavfi', '-i', `${g}=size=960x540:rate=30,format=yuv420p,noise=alls=6:allf=t`, '-t', '4', ...X264(18), f])
      return f
    })
    const seg = (src, inS, f) => ff(['-ss', String(inS), '-i', src, '-vf', `scale=${CW}:${CH},setsar=1`, '-frames:v', String(FPS), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', '-video_track_timescale', '90000', f])
    const lane = (i, srcIdx, out) => {
      const a = P(`seg${out}a.mp4`), b = P(`seg${out}b.mp4`)
      seg(srcs[srcIdx], (i % 3) * 0.5, a)
      seg(srcs[(srcIdx + 1) % 4], 1 + (i % 2) * 0.5, b)
      const list = P(`${out}.txt`)
      writeFileSync(list, Array.from({ length: SECONDS }, (_, k) => `file '${(k % 2 ? b : a).replace(/\\/g, '/')}'`).join('\n'))
      const f = P(`${out}.mp4`)
      ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', f])
      return f
    }
    const lanes = Array.from({ length: N }, (_, i) => lane(i, i % 4, `lane${i}`))
    const changed = lane(99, 2, 'lane5b')
    const lanesChanged = lanes.map((f, i) => (i === 5 ? changed : f))
    const audio = P('mix.m4a'), audio2 = P('mix2.m4a')
    ff(['-f', 'lavfi', '-i', `sine=frequency=440:sample_rate=48000`, '-t', String(SECONDS), '-ac', '2', '-c:a', 'aac', '-b:a', '192k', audio])
    ff(['-f', 'lavfi', '-i', `sine=frequency=660:sample_rate=48000`, '-t', String(SECONDS), '-ac', '2', '-c:a', 'aac', '-b:a', '192k', audio2])

    const full = (ls, aud, enc, out, vf = '') =>
      ff([...laneInputs(ls), '-i', aud, '-filter_complex', grid(N, vf ? `[g];[g]${vf}[v]` : '[v]'), '-map', '[v]', '-map', `${N}:a`, '-c:a', 'copy', '-r', String(FPS), ...enc, ...T, out])

    // ---- A: today (single scene) ----
    R.rows.A_today_full = await rounds(ROUNDS, () => full(lanes, audio, X264(20), P('A.mp4')))
    R.rows.A_today_full.outMB = mb(P('A.mp4'))
    const mdA = videoMd5(P('A.mp4'))

    // ---- B: codec-neutral boundary (compose process -> raw yuv420p frames -> encoder process) ----
    R.rows.B_pipe_compose_to_encoder = await rounds(ROUNDS, () =>
      ffPipe(
        [...laneInputs(lanes), '-filter_complex', grid(), '-map', '[v]', '-r', String(FPS), ...T, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', 'pipe:1'],
        ['-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', '-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'copy', ...X264(20), ...T, P('B.mp4')]
      )
    )
    R.exact.B_vs_A = videoMd5(P('B.mp4')) === mdA

    // ---- C: lossless master, then deliverables from it ----
    R.rows.C_master_x264qp0 = await rounds(1, () => ff([...laneInputs(lanes), '-filter_complex', grid(), '-map', '[v]', '-an', '-r', String(FPS), ...LOSSLESS_X264, ...T, P('master.mkv')]))
    R.rows.C_master_x264qp0.outMB = mb(P('master.mkv'))
    R.rows.C_master_ffv1 = await rounds(1, () => ff([...laneInputs(lanes), '-filter_complex', grid(), '-map', '[v]', '-an', '-r', String(FPS), ...LOSSLESS_FFV1, ...T, P('master_ffv1.mkv')]))
    R.rows.C_master_ffv1.outMB = mb(P('master_ffv1.mkv'))
    R.exact.master_x264qp0_lossless = videoMd5(P('master.mkv')) === videoMd5(P('master_ffv1.mkv'))
    const fromMaster = (master, aud, enc, out, vf = '') =>
      ff(['-threads', THREADS, '-i', master, '-i', aud, ...(vf ? ['-vf', vf] : []), '-map', '0:v', '-map', '1:a', '-c:a', 'copy', '-r', String(FPS), ...enc, ...T, out])
    R.rows.C_deliver_from_master = await rounds(ROUNDS, () => fromMaster(P('master.mkv'), audio, X264(20), P('C.mp4')))
    R.exact.C_vs_A = videoMd5(P('C.mp4')) === mdA
    R.rows.C_deliver_from_ffv1_master = await rounds(ROUNDS, () => fromMaster(P('master_ffv1.mkv'), audio, X264(20), P('Cf.mp4')))
    R.exact.Cffv1_vs_A = videoMd5(P('Cf.mp4')) === mdA
    // quality change (standard -> small): today recomposes; the graph re-encodes from the master
    R.rows.C_quality_change_today = await rounds(ROUNDS, () => full(lanes, audio, X264(23), P('Cq_today.mp4')))
    R.rows.C_quality_change_from_master = await rounds(ROUNDS, () => fromMaster(P('master.mkv'), audio, X264(23), P('Cq_graph.mp4')))
    R.exact.Cq_graph_vs_today = videoMd5(P('Cq_graph.mp4')) === videoMd5(P('Cq_today.mp4'))

    // ---- D: audio-only edit ----
    R.rows.D_audio_change_today = await rounds(ROUNDS, () => full(lanes, audio2, X264(20), P('D_today.mp4')))
    R.rows.D_audio_change_remux = await rounds(ROUNDS, () => ff(['-i', P('A.mp4'), '-i', audio2, '-map', '0:v', '-map', '1:a', '-c', 'copy', P('D_graph.mp4')]))
    R.exact.D_video_vs_today = videoMd5(P('D_graph.mp4')) === videoMd5(P('D_today.mp4'))
    R.exact.D_audio_vs_today = audioMd5(P('D_graph.mp4')) === audioMd5(P('D_today.mp4'))

    // ---- E: four deliverables ----
    const D4 = [
      ['1080p', '', X264(20)],
      ['720p-small', 'scale=1280:720', X264(23)],
      ['vertical-9x16', 'crop=608:1080:656:0', X264(20)],
      ['captioned', 'drawbox=x=0:y=900:w=1920:h=120:color=black@0.6:t=fill', X264(20)]
    ]
    R.rows.E_four_today_separate = await rounds(ROUNDS, () => {
      let ms = 0, cpuS = 0, maxRssMB = 0
      D4.forEach(([n, vf, enc]) => { const r = full(lanes, audio, enc, P(`E_sep_${n}.mp4`), vf); ms += r.ms; cpuS += r.cpuS; maxRssMB = Math.max(maxRssMB, r.maxRssMB) })
      return { ms, cpuS: +cpuS.toFixed(2), maxRssMB }
    })
    const splitGraph = `${grid(N, '[g]')};[g]split=4[s0][s1][s2][s3];` + D4.map(([, vf], i) => `[s${i}]${vf || 'null'}[o${i}]`).join(';')
    R.rows.E_four_one_compose_split = await rounds(ROUNDS, () =>
      ff([...laneInputs(lanes), '-i', audio, '-filter_complex', splitGraph, ...D4.flatMap(([n, , enc], i) => ['-map', `[o${i}]`, '-map', `${N}:a`, '-c:a', 'copy', '-r', String(FPS), ...enc, ...T, P(`E_one_${n}.mp4`)])])
    )
    R.rows.E_four_from_master = await rounds(ROUNDS, () => {
      let ms = 0, cpuS = 0, maxRssMB = 0
      D4.forEach(([n, vf, enc]) => { const r = fromMaster(P('master.mkv'), audio, enc, P(`E_m_${n}.mp4`), vf); ms += r.ms; cpuS += r.cpuS; maxRssMB = Math.max(maxRssMB, r.maxRssMB) })
      return { ms, cpuS: +cpuS.toFixed(2), maxRssMB }
    })
    R.exact.E_split_vs_separate = Object.fromEntries(D4.map(([n]) => [n, videoMd5(P(`E_one_${n}.mp4`)) === videoMd5(P(`E_sep_${n}.mp4`))]))
    R.exact.E_master_vs_separate = Object.fromEntries(D4.map(([n]) => [n, videoMd5(P(`E_m_${n}.mp4`)) === videoMd5(P(`E_sep_${n}.mp4`))]))

    // ---- F: one panel changed ----
    R.rows.F_panel_change_today = await rounds(ROUNDS, () => full(lanesChanged, audio, X264(20), P('F_today.mp4')))
    const [px, py] = pos[5]
    R.rows.F_panel_patch_master = await rounds(ROUNDS, () =>
      ff(['-threads', THREADS, '-i', P('master.mkv'), '-i', changed, '-i', audio, '-filter_complex', `[0:v][1:v]overlay=x=${px}:y=${py}:eof_action=pass,format=yuv420p[v]`, '-map', '[v]', '-map', '2:a', '-c:a', 'copy', '-r', String(FPS), ...X264(20), ...T, P('F_graph.mp4')])
    )
    R.exact.F_patch_vs_today = videoMd5(P('F_graph.mp4')) === videoMd5(P('F_today.mp4'))

    writeFileSync(path.join('planning', 'reports', 'render-proto-results.json'), JSON.stringify(R, null, 2))
    const md = [
      `# Render graph prototype results (${R.at})`,
      '',
      `Synthetic loop-heavy scene: ${N} panels ${CW}x${CH} on ${R.size}, ${SECONDS} s at ${FPS} fps, 4 noisy 540p sources, 2 x 1 s loop segments per panel; libx264 veryfast (today's final encoder args), ${THREADS} threads, ${R.cpu} (${R.cpus} logical). ${ROUNDS} rounds, median wall shown. NOT a quiet PC run: indicative.`,
      '',
      '| Row | Wall ms (runs) | CPU s | Peak RSS MB | Out MB |',
      '|---|---|---|---|---|',
      ...Object.entries(R.rows).map(([k, r]) => `| ${k} | ${r.ms} (${(r.runsMs ?? [r.ms]).join(', ')}) | ${r.cpuS ?? ''} | ${r.maxRssMB ?? ''} | ${r.outMB ?? ''} |`),
      '',
      '## Bit-exact checks (decoded frame MD5)',
      '',
      ...Object.entries(R.exact).map(([k, v]) => `- ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
    ].join('\n')
    writeFileSync(path.join('planning', 'reports', 'render-proto-results.md'), md + '\n')
    console.log(md)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
