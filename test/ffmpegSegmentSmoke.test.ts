// Smoke test: the real bundled ffmpeg accepts the input/output options the segment encoder passes.
// Guards against a bundled-binary change silently breaking export ("Option not found").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { FFMPEG, runFfmpeg } from '../src/main/ffmpeg'

function ff(args: string[]): string {
  try {
    return execFileSync(FFMPEG, ['-hide_banner', '-y', '-nostats', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    throw new Error(`ffmpeg ${args.join(' ')}\n${(e as { stderr?: string }).stderr ?? e}`)
  }
}

test('bundled ffmpeg accepts the segment encoder options on a tiny clip', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-ffsmoke-'))
  try {
    const src = path.join(dir, 'clip.mp4')
    ff(['-f', 'lavfi', '-i', 'testsrc=s=64x64:r=30:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', src])
    const part = path.join(dir, 'seg.part.mp4')
    ff([
      '-ss', '0.000', '-stream_loop', '-1', '-t', '2.000', '-i', src,
      '-filter_complex', '[0:v]scale=64:64,format=yuv420p[v]', '-map', '[v]',
      '-an', '-frames:v', '10', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-r', '30', '-video_track_timescale', '90000', part
    ])
    assert.ok(statSync(part).size > 0)
    // Same through the app's runner (adds -progress pipe:1, protected-path handling).
    const part2 = path.join(dir, 'seg2.part.mp4')
    await runFfmpeg(['-ss', '0.000', '-stream_loop', '-1', '-t', '2.000', '-i', src, '-filter_complex', '[0:v]scale=64:64,format=yuv420p[v]', '-map', '[v]', '-an', '-frames:v', '10', '-c:v', 'libx264', '-r', '30', '-video_track_timescale', '90000', part2])
    assert.ok(statSync(part2).size > 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
