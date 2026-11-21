import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { FFMPEG, runFfmpeg } from '../src/main/ffmpeg'
import { mmencWriteUsable } from '../src/main/mmencOutput'
import { stackJob, type BgPiece, type StackLayer } from '../src/main/bgSegments'
import { sliceInput } from '../src/main/graphs'
import { sealedConcatFilter } from '../src/main/segmentContainer'
import { listLine } from '../src/main/renderAudio'
import { resetScratch, scratchFfmpegWrite, scratchPath, scratchRemove, setScratchRoot } from '../src/main/scratch'

/**
 * SEC-scratch-intermediates-composites-bg-impl, checkpoint 1: background pieces are sealed scratch files that the joins,
 * stacked layers and slice pads read through `-i <scratch path>`; the decoded frames equal the plain run.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false
const FPS = '30'
const md5s = (args: string[]): string[] => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 256 << 20 })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
}
const codec = ['-an', '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'yuv420p', '-r', FPS, '-video_track_timescale', '90000']
const src = (hue: number, n: number): string[] => ['-f', 'lavfi', '-i', `testsrc2=size=160x90:rate=${FPS}`, '-vf', `hue=h=${hue}`, '-frames:v', String(n), ...codec]

test('background pieces: multi-piece join, stack and slice pad from sealed files equal the plain run; nothing plain is left', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-bgseal-'))
  const root = path.join(dir, 'scratch')
  setScratchRoot(() => root)
  resetScratch()
  const signal = new AbortController().signal
  try {
    const plain: string[] = []
    const sealed: string[] = []
    for (let i = 0; i < 3; i++) {
      const p = path.join(dir, `p${i}.mov`)
      const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...src(i * 40, 9 + i), p], { encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      plain.push(p)
      const dst = await scratchPath('.mov')
      await scratchFfmpegWrite({ args: ['-hide_banner', '-loglevel', 'error', '-y', ...src(i * 40, 9 + i)], dst, signal })
      sealed.push(dst)
    }
    const decode = async (file: string): Promise<string[]> => {
      const out = path.join(dir, `dec-${path.basename(file)}.mkv`)
      await runFfmpeg(['-y', '-i', file, '-map', '0:v', '-c:v', 'ffv1', out], { signal })
      return md5s(['-i', out, '-pix_fmt', 'yuv420p'])
    }

    // 1. multi-piece background: the sealed filter join equals the plain copy-join.
    const list = path.join(dir, 'l.txt')
    writeFileSync(list, plain.map(listLine).join('\n'))
    const plainJoin = path.join(dir, 'join.mov')
    assert.equal(spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', plainJoin]).status, 0)
    const sealedJoin = await sealedConcatFilter(sealed, signal)
    assert.deepEqual(await decode(sealedJoin), md5s(['-i', plainJoin, '-pix_fmt', 'yuv420p']), 'joined frames')

    // 2. stacked layers: the real stack graph reading sealed layer files equals the one reading plain files.
    const layer = (file: string, opacity: number): StackLayer => ({ plan: { key: file, file, frames: 9, pieces: [] }, opacity, blend: 'normal' })
    const comp = (files: string[]): BgPiece => ({ color: '#102030', count: 9, from: 0, comp: { layers: [layer(files[0], 1), layer(files[1], 0.5)] } }) as unknown as BgPiece
    const run = async (files: string[], dst: string, seal: boolean): Promise<void> => {
      const job = stackJob(comp(files), comp(files).comp!.layers, 160, 90, 30)
      const args = ['-y', ...job.inputs, '-filter_complex', job.graph, '-map', '[v]', '-frames:v', '9', ...codec]
      if (seal) await scratchFfmpegWrite({ args, dst, signal })
      else {
        const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args, dst], { encoding: 'utf8' })
        assert.equal(r.status, 0, r.stderr)
      }
    }
    const plainStack = path.join(dir, 'stack.mov')
    await run([plain[0], plain[1]], plainStack, false)
    const sealedStack = await scratchPath('.mov')
    await run([sealed[0], sealed[1]], sealedStack, true)
    assert.deepEqual(await decode(sealedStack), md5s(['-i', plainStack, '-pix_fmt', 'yuv420p']), 'stack frames')

    // 3. slice pad: a seek (-ss) into the sealed background gives the same frames as into the plain one.
    const padArgs = (file: string): string[] => ['-y', ...sliceInput({ file, key: 'k', x: 0, y: 0, from: 4, flip: '' }, 5, 30), '-frames:v', '5', ...codec]
    const plainPad = path.join(dir, 'pad.mov')
    assert.equal(spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...padArgs(plainJoin), plainPad]).status, 0)
    const sealedPad = await scratchPath('.mov')
    await scratchFfmpegWrite({ args: padArgs(sealedJoin), dst: sealedPad, signal })
    assert.deepEqual(await decode(sealedPad), md5s(['-i', plainPad, '-pix_fmt', 'yuv420p']), 'slice pad frames')

    // 4. only sealed (MMENC2) files exist in the scratch folder: no plain bytes of any piece or composite.
    for (const f of readdirSync(root)) {
      const head = Buffer.from(await import('node:fs').then((fs) => fs.readFileSync(path.join(root, f)).subarray(0, 8)))
      assert.equal(head.toString('latin1').startsWith('MMENC'), true, `${f} is sealed`)
    }
    for (const f of [...sealed, sealedJoin, sealedStack, sealedPad]) await scratchRemove(f)
    assert.deepEqual(existsSync(root) ? readdirSync(root) : [], [], 'nothing left in scratch')
  } finally {
    mkdirSync(dir, { recursive: true })
    rmSync(dir, { recursive: true, force: true })
  }
})
