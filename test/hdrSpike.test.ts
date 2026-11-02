// T25 spike (not committed), round 3: 10-bit intermediates and tag survival through concat copy.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'

const FF = ffmpegPath as unknown as string
const FP = ffprobeStatic.path
const run = (bin: string, args: string[]): { ok: boolean; out: Buffer; err: string; ms: number } => {
  const t = Date.now()
  const r = spawnSync(bin, args, { maxBuffer: 1 << 28 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0), err: (r.stderr ?? '').toString().trim().split('\n').slice(-2).join(' | '), ms: Date.now() - t }
}
const log = (k: string, v: unknown): void => console.log(`HDRSPIKE ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
const tags = (f: string): unknown => {
  const p = run(FP, ['-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', f])
  const s = JSON.parse(p.out.toString() || '{}').streams?.[0] ?? {}
  return { pix: s.pix_fmt, trc: s.color_transfer, prim: s.color_primaries, space: s.color_space, profile: s.profile }
}

test('HDR spike 3', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdr-'))
  try {
    const src = ['-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=1']
    const meta = ['-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc']
    const x264 = path.join(dir, 'a.mp4')
    const r1 = run(FF, ['-v', 'error', ...src, '-vf', 'format=yuv420p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p10le', ...meta, x264])
    log('libx264 high10 segment', { ok: r1.ok, err: r1.err, tags: r1.ok ? tags(x264) : null })
    const b = path.join(dir, 'b.mp4')
    run(FF, ['-v', 'error', ...src, '-vf', 'format=yuv420p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p10le', ...meta, b])
    const list = path.join(dir, 'list.txt')
    writeFileSync(list, `file '${x264.replace(/\\/g, '/')}'\nfile '${b.replace(/\\/g, '/')}'\n`)
    const cat = path.join(dir, 'cat.mp4')
    const r2 = run(FF, ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', cat])
    log('concat copy keeps tags', { ok: r2.ok, err: r2.err, tags: r2.ok ? tags(cat) : null })
    const av1 = path.join(dir, 'av1.mp4')
    const r3 = run(FF, ['-v', 'error', ...src, '-frames:v', '5', '-vf', 'format=yuv420p10le', '-c:v', 'libaom-av1', '-cpu-used', '8', '-crf', '30', '-pix_fmt', 'yuv420p10le', ...meta, av1])
    log('libaom-av1 10-bit', { ok: r3.ok, ms: r3.ms, err: r3.err, tags: r3.ok ? tags(av1) : null })
    const nv = path.join(dir, 'nv.mp4')
    const r4 = run(FF, ['-v', 'error', ...src, '-frames:v', '5', '-c:v', 'hevc_nvenc', '-profile:v', 'main10', '-pix_fmt', 'p010le', ...meta, nv])
    log('hevc_nvenc main10 (needs NVIDIA)', { ok: r4.ok, err: r4.err, tags: r4.ok ? tags(nv) : null })
    const x265 = path.join(dir, 'x265.mp4')
    const r5 = run(FF, ['-v', 'error', ...src, '-frames:v', '5', '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le', ...meta, x265])
    log('libx265 without x265-params tags', { ok: r5.ok, tags: r5.ok ? tags(x265) : null })
    const fr = run(FP, ['-v', 'error', '-read_intervals', '%+#1', '-show_frames', '-of', 'json', x265])
    log('libx265 side data without master-display', JSON.parse(fr.out.toString() || '{}').frames?.[0]?.side_data_list ?? 'none')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
