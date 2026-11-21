import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { FFMPEG } from '../src/main/ffmpeg'
import { listLine } from '../src/main/renderAudio'

/**
 * SEC-scratch-intermediates-composites-webp checkpoint 1 spike: can composites be joined without the concat demuxer
 * (which cannot open `mmenc:` entries) by remuxing each to MPEG-TS on a pipe, offsetting timestamps, and stream-copying the
 * concatenated byte stream? Compared against the concat-demuxer copy-join, frame by frame.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false
const md5s = (file: string): string[] => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 256 << 20 })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
}
const FPS = 30
for (const [name, codec] of [
  ['h264', ['-c:v', 'libx264', '-crf', '23', '-bf', '2']],
  ['hevc', ['-c:v', 'libx265', '-crf', '28', '-x265-params', 'log-level=error']]
] as const) {
  test(`measurement: ts-pipe join is not frame-equal to the concat-demuxer copy join (${name})`, { skip }, async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mm-tsjoin-'))
    try {
      const frames = [20, 13, 31]
      const parts = frames.map((n, i) => {
        const p = path.join(dir, `c${i}.mp4`)
        const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=160x96:rate=${FPS}`, '-vf', `hue=h=${i * 90}`, '-frames:v', String(n), '-an', ...codec, '-pix_fmt', 'yuv420p', '-video_track_timescale', '90000', p], { encoding: 'utf8' })
        assert.equal(r.status, 0, r.stderr)
        return p
      })
      const list = path.join(dir, 'l.txt')
      writeFileSync(list, parts.map(listLine).join('\n'))
      const ref = path.join(dir, 'ref.mp4')
      assert.equal(spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', ref]).status, 0)

      const t0 = Date.now()
      const out = path.join(dir, 'ts.mp4')
      const sink = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'mpegts', '-i', 'pipe:0', '-c', 'copy', '-movflags', '+frag_keyframe+empty_moov+default_base_moof', out], { stdio: ['pipe', 'ignore', 'pipe'] })
      let err = ''
      sink.stderr.on('data', (d: Buffer) => (err += d))
      const done = new Promise<number | null>((res) => sink.on('close', res))
      let at = 0
      for (const [i, p] of parts.entries()) {
        const src = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', p, '-c', 'copy', '-output_ts_offset', (at / FPS).toFixed(6), '-muxdelay', '0', '-muxpreload', '0', '-f', 'mpegts', 'pipe:1'], { stdio: ['ignore', 'pipe', 'pipe'] })
        await new Promise<void>((res, rej) => {
          src.stdout.on('data', (d: Buffer) => void sink.stdin.write(d))
          src.on('close', (c) => (c === 0 ? res() : rej(new Error(`piece ${i} exit ${c}`))))
        })
        at += frames[i]
      }
      sink.stdin.end()
      assert.equal(await done, 0, err)
      console.log(`${name}: ts-pipe join ${Date.now() - t0} ms`)
      // Recorded measurement (docs/SECURITY.md exception): the TS-pipe join drops a frame at a boundary, so it is NOT a
      // lossless substitute for the concat-demuxer copy join. If this ever becomes equal, the exception can be re-evaluated.
      const got = md5s(out)
      const want = md5s(ref)
      assert.equal(want.length, frames.reduce((a, b) => a + b, 0))
      assert.notDeepEqual(got, want, 'ts-pipe join is not frame-equal')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
