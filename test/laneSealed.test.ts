import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { FFMPEG, runFfmpeg } from '../src/main/ffmpeg'
import { mmencWriteUsable } from '../src/main/mmencOutput'
import { laneSealable, sealedConcatCopy } from '../src/main/segmentContainer'
import { resetScratch, scratchRemove, setScratchRoot } from '../src/main/scratch'
import { listLine } from '../src/main/renderAudio'

/**
 * SEC-scratch-intermediates-sealed-segments cp3, checkpoint 1: the lane file of a protected export (copy-join of one
 * stream's segments) is a sealed scratch file; decoded frames equal the plain lane, also through an overlay compose.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false
const md5s = (args: string[]): string[] => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
}

test('laneSealable: only .mov/.mp4 lanes up to one concat run', () => {
  assert.equal(laneSealable(3, '.mov'), true)
  assert.equal(laneSealable(500, '.mp4'), true)
  assert.equal(laneSealable(501, '.mov'), false)
  assert.equal(laneSealable(3, '.mkv'), false)
})

for (const ext of ['.mov', '.mp4']) {
  test(`sealed lane (${ext}) decodes frame-exact like the plain lane and leaves no plain lane file`, { skip }, async (t) => {
    if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
    const dir = mkdtempSync(path.join(tmpdir(), 'mm-lane-'))
    const root = path.join(dir, 'scratch')
    setScratchRoot(() => root)
    resetScratch()
    try {
      const work = path.join(dir, 'work')
      mkdirSync(work)
      const codec = ext === '.mov' ? ['-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'yuv420p'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']
      const fps = '30000/1001'
      const counts = [37, 41, 29]
      const segs = counts.map((n, i) => {
        const f = path.join(dir, `s${i}${ext}`)
        const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=320x240:rate=${fps}`, '-an', '-frames:v', String(n), ...codec, '-r', fps, '-video_track_timescale', '90000', f], { encoding: 'utf8' })
        assert.equal(r.status, 0, r.stderr)
        return f
      })
      const list = path.join(dir, 'plain.txt')
      writeFileSync(list, segs.map(listLine).join('\n'))
      const plain = path.join(dir, `plain${ext}`)
      const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', plain], { encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)

      const sealed = await sealedConcatCopy(segs, work, 'lane_0_0', ext, new AbortController().signal)
      assert.ok(sealed.startsWith(root), 'the lane lives in the scratch folder')
      assert.deepEqual(readdirSync(work), [], 'no concat list or plain lane file is left in the work folder')

      // Compose as the export does: restamped lane over a colour base, read through mmenc by runFfmpeg.
      const graph = 'color=c=black:s=320x240:r=30000/1001,format=yuv420p[b];[0:v]settb=1001/30000,setpts=N[a];[b][a]overlay[v]'
      const out = path.join(dir, 'composed.mkv')
      await runFfmpeg(['-y', '-i', sealed, '-filter_complex', graph, '-map', '[v]', '-frames:v', '107', '-c:v', 'ffv1', out], { signal: new AbortController().signal })
      assert.deepEqual(md5s(['-i', out, '-pix_fmt', 'yuv420p']), md5s(['-i', plain, '-filter_complex', graph, '-map', '[v]', '-frames:v', '107', '-pix_fmt', 'yuv420p']), 'composed frames equal the plain lane')

      await scratchRemove(sealed)
      assert.deepEqual(existsSync(root) ? readdirSync(root) : [], [], 'nothing left in scratch')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
