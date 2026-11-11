// ARCH-codec-public-safe-segments-and-binary cp2: a real 2-clip montage made the way render.ts makes it, with the
// public-safe profile selected by MM_BUILD_PROFILE (this file runs in its own test process). render.ts itself can't be
// loaded by this runner (test/bench/renderBench.test.ts), so the same builders it uses run here: segmentPicture +
// segmentEncodeArgs per clip, joinGraph for the dissolve, concat copy per lane, sceneGraph + formatEncodeArgs for the
// final AV1 / VP9 file. Segments must be FFV1 in .mov; the output must probe as the chosen codec.
process.env.MM_BUILD_PROFILE = 'public-safe'

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import type { MediaItem } from '../src/shared/types'
import { FFMPEG as APP_FFMPEG, FFPROBE as APP_FFPROBE } from '../src/main/ffmpeg'
import { containerArgs, formatEncodeArgs, pickAv1CpuEncoder, segmentCacheTag, segmentEncodeArgs, segmentExt, setAv1CpuEncoder } from '../src/main/encoderArgs'
import { segmentPicture } from '../src/main/segmentGraph'
import { joinGraph } from '../src/main/graphs'
import { sceneGraph } from '../src/main/sceneGraph'
import { exportFormat, resolveBuildProfile } from '../src/shared/exportFormats'
import { CPU_ENCODER } from '../src/shared/perf'
import { scenePlans } from './sceneFixture'

// Run against the real public-safe binary when it has been built (npm run build:ffmpeg -- --profile public-safe stages
// it in vendor/ffmpeg-public-safe); otherwise the app's usual FFmpeg (the AV1/VP9 checks still prove the arguments).
const psDir = path.join(import.meta.dirname, '..', 'vendor', 'ffmpeg-public-safe')
const PUBLIC_SAFE_BIN = existsSync(path.join(psDir, 'ffmpeg.exe')) && existsSync(path.join(psDir, 'ffprobe.exe'))
const FFMPEG = PUBLIC_SAFE_BIN ? path.join(psDir, 'ffmpeg.exe') : APP_FFMPEG
const FFPROBE = PUBLIC_SAFE_BIN ? path.join(psDir, 'ffprobe.exe') : APP_FFPROBE
console.log(`FFmpeg under test: ${FFMPEG}`)
const fps = 30
const lookBase = { fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
const video = (p: string): MediaItem => ({ id: p, path: p, name: 'v', kind: 'video', naturalDuration: 2, width: 320, height: 180, durationOverride: null, filter: 'inherit', panels: [] })
const run = (bin: string, args: string[]): { ok: boolean; out: string; err: string } => {
  const r = spawnSync(bin, args, { maxBuffer: 1 << 26, windowsHide: true })
  return { ok: r.status === 0, out: (r.stdout ?? '').toString(), err: (r.stderr ?? '').toString().split('\n').slice(-6).join(' | ') }
}
const ff = (args: string[]): void => {
  const r = run(FFMPEG, ['-v', 'error', '-y', ...args])
  assert.ok(r.ok, r.err)
}
const probe = (file: string): { codec: string; format: string; frames: number } => {
  const r = run(FFPROBE, ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,nb_read_frames:format=format_name', '-of', 'json', file])
  const j = JSON.parse(r.out)
  return { codec: j.streams[0].codec_name, format: j.format.format_name, frames: Number(j.streams[0].nb_read_frames) }
}
const encoders = run(FFMPEG, ['-hide_banner', '-encoders']).out
// As the app does after its backend probe: the CPU AV1 encoder is the first of the registry order this FFmpeg has.
const present = new Set(encoders.split(/\r?\n/).map((l) => l.trim().split(/\s+/)[1]).filter(Boolean))
const av1 = pickAv1CpuEncoder(present)
if (av1) setAv1CpuEncoder(av1)

test('MM_BUILD_PROFILE=public-safe selects FFV1 .mov segments', () => {
  assert.equal(resolveBuildProfile(), 'public-safe')
  assert.equal(segmentExt(), '.mov')
  assert.equal(segmentEncodeArgs(CPU_ENCODER, 2, null).codec[1], 'ffv1')
  assert.equal(segmentCacheTag(CPU_ENCODER, null), 'ffv1')
})

test('real public-safe binary: AV1 via libsvtav1, FFV1 present, no GPL encoder inside', { skip: !PUBLIC_SAFE_BIN && 'vendor/ffmpeg-public-safe not built' }, () => {
  assert.equal(av1, 'libsvtav1')
  assert.ok(present.has('ffv1'))
  for (const gpl of ['libx264', 'libx265', 'libx264rgb']) assert.ok(!present.has(gpl), `${gpl} is inside the public-safe binary`)
})

for (const id of ['mp4-av1', 'webm-vp9'] as const) {
  const fmt = exportFormat(id)
  const final = formatEncodeArgs(fmt, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
  const name = final.codec[final.codec.indexOf('-c:v') + 1]
  const missing = !encoders.includes(` ${name} `) && `${name} is not in this FFmpeg build`
  test(`real public-safe montage on this PC: 2 clips + dissolve -> FFV1 .mov segments -> ${fmt.video} ${fmt.ext}`, { skip: missing }, () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mm-pubmont-'))
    try {
      const ext = segmentExt()
      const e = segmentEncodeArgs(CPU_ENCODER, 2, null)
      // The scene (two panels side by side, both from one lane); segments are made at the panel's size.
      const { project, plans } = scenePlans({}, ['2x1'], 2)
      const sc = plans[0]
      const [W, H] = project.render.resolution.split('x').map(Number)
      const rect = sc.rects[0] as unknown as { w: number; h: number }
      const look = { ...lookBase, cw: rect.w, ch: rect.h }
      // Two source clips (lossless sources, so the fixture needs no H.264 encoder).
      const srcA = path.join(dir, 'a-src.mkv')
      const srcB = path.join(dir, 'b-src.mkv')
      ff(['-f', 'lavfi', '-i', `testsrc2=size=320x180:rate=${fps}`, '-t', '2', '-c:v', 'ffv1', '-pix_fmt', 'yuv420p', srcA])
      ff(['-f', 'lavfi', '-i', `smptebars=size=320x180:rate=${fps}`, '-t', '2', '-c:v', 'ffv1', '-pix_fmt', 'yuv420p', srcB])
      // Clip segments (encodeSegment's output options).
      const segOut = (n: number, file: string): string[] => ['-an', '-frames:v', String(n), ...e.codec, '-r', String(fps), '-video_track_timescale', '90000', file]
      const makeSeg = (src: string, file: string): void => {
        const c = { item: video(src), start: 0, duration: 1, hold: 0, filter: 'none' as const }
        const graph = `${segmentPicture({ clip: c, look, play: fps, skip: 0, lead: 0 } as never, fps, () => '')}[v]`
        ff(['-i', src, '-filter_complex', graph, '-map', '[v]', ...segOut(fps, file)])
      }
      const a = path.join(dir, `a${ext}`)
      const b = path.join(dir, `b${ext}`)
      makeSeg(srcA, a)
      makeSeg(srcB, b)
      // A dissolve between them (encodeJoin's output options).
      const j = path.join(dir, `join${ext}`)
      ff(['-i', a, '-i', b, '-filter_complex', joinGraph({ index: 1, at: 15, before: 6, after: 6, kind: 'dissolve', color: '#000000' }, look.cw, look.ch, fps, null), '-map', '[v]', ...segOut(12, j)])
      for (const f of [a, b, j]) {
        const p = probe(f)
        assert.equal(p.codec, 'ffv1', f)
        assert.ok(p.format.includes('mov'), `${f}: ${p.format}`)
      }
      // The lane: segments joined without re-encoding (concatCopy).
      const list = path.join(dir, 'lane.txt')
      writeFileSync(list, [a, j, b].map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'))
      const lane = path.join(dir, `lane_0_0${ext}`)
      ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', lane])
      assert.deepEqual(probe(lane), { codec: 'ffv1', format: probe(lane).format, frames: 72 })
      // The scene graph over the lane and the final file in the chosen format.
      const g =sceneGraph(sc, new Map(sc.timeline.lanes.map((l) => [l.panel, lane])), project.render)
      const out = path.join(dir, `montage${fmt.ext}`)
      ff([...g.inputs, '-filter_complex', g.graph, '-map', '[v]', '-an', '-frames:v', '72', '-r', String(fps), ...final.codec, ...containerArgs(fmt), out])
      const p = probe(out)
      assert.equal(p.codec, fmt.video)
      assert.equal(p.frames, 72)
      const size = run(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out]).out.trim()
      assert.equal(size, `${W},${H}`)
      assert.ok(!final.codec.some((x) => /x264|x265/.test(x)), 'no GPL encoder in the final args')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
