import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { FFMPEG } from '../src/main/ffmpeg'
import { mmencWriteUsable } from '../src/main/mmencOutput'
import { sealedConcatFilter } from '../src/main/segmentContainer'
import { resetScratch, scratchFfmpegWrite, scratchPath, scratchRemove, setScratchRoot } from '../src/main/scratch'
import { listLine } from '../src/main/renderAudio'

/**
 * SEC-scratch-intermediates-sealed-segments-cp3b, checkpoint 1: a lane of SEALED segments is joined through the concat
 * filter (one `-i mmenc:` per segment) into a sealed FFV1 lane; decoded frames equal the plain copy-join.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false
const md5s = (args: string[]): string[] => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 256 << 20 })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
}

for (const count of [3, 60]) {
  test(`sealed segments (${count}) join through the concat filter frame-exact like the plain copy-join`, { skip }, async (t) => {
    if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
    const dir = mkdtempSync(path.join(tmpdir(), 'mm-lanej-'))
    const root = path.join(dir, 'scratch')
    setScratchRoot(() => root)
    resetScratch()
    try {
      const fps = '30000/1001'
      const plainSegs: string[] = []
      const sealedSegs: string[] = []
      for (let i = 0; i < count; i++) {
        const n = 7 + (i % 5)
        const src = ['-f', 'lavfi', '-i', `testsrc2=size=160x120:rate=${fps}`, '-vf', `hue=h=${i * 7}`, '-an', '-frames:v', String(n), '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'yuv420p', '-r', fps, '-video_track_timescale', '90000']
        const plain = path.join(dir, `p${i}.mov`)
        const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...src, plain], { encoding: 'utf8' })
        assert.equal(r.status, 0, r.stderr)
        plainSegs.push(plain)
        const dst = await scratchPath('.mov')
        await scratchFfmpegWrite({ args: ['-hide_banner', '-loglevel', 'error', ...src], dst, signal: new AbortController().signal })
        sealedSegs.push(dst)
      }
      const list = path.join(dir, 'plain.txt')
      writeFileSync(list, plainSegs.map(listLine).join('\n'))
      const plainLane = path.join(dir, 'plain-lane.mov')
      const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', plainLane], { encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)

      const t0 = Date.now()
      const lane = await sealedConcatFilter(sealedSegs, new AbortController().signal)
      const ms = Date.now() - t0
      t.diagnostic(`${count} segments joined sealed in ${ms} ms`)
      assert.ok(lane.startsWith(root), 'the lane lives in the scratch folder')

      // Read the sealed lane back through mmenc exactly as a compose does: a sealed copy to a plain temp is NOT allowed
      // in production, so compare through a second sealed transform that outputs framemd5 via the plain path in the test only.
      const { runFfmpeg } = await import('../src/main/ffmpeg')
      const out = path.join(dir, 'lane-decoded.mkv')
      await runFfmpeg(['-y', '-i', lane, '-map', '0:v', '-c:v', 'ffv1', out], { signal: new AbortController().signal })
      assert.deepEqual(md5s(['-i', out, '-pix_fmt', 'yuv420p']), md5s(['-i', plainLane, '-pix_fmt', 'yuv420p']), 'decoded frames equal the plain lane')

      for (const f of [lane, ...sealedSegs]) await scratchRemove(f)
      assert.deepEqual(existsSync(root) ? readdirSync(root) : [], [], 'nothing left in scratch')
    } finally {
      mkdirSync(dir, { recursive: true })
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
