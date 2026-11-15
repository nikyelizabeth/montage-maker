import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { destroyScratch, resetScratch, scratchFfmpegRead, scratchFfmpegWrite, scratchPath, setScratchRoot } from '../src/main/scratch'

/**
 * Sealed scratch for FFmpeg intermediates (SEC-scratch-intermediates-sequential-design cp2): FFmpeg writes a scratch
 * file through `mmenc:` and a later FFmpeg run reads it back with the key delivered by pipe. Needs the self-built binary.
 */
const root = process.cwd()
const BIN = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe']
  .map((p) => path.join(root, p))
  .find((p) => existsSync(p) && /mmenc_header/.test(spawnSync(p, ['-hide_banner', '-h', 'protocol=mmenc'], { encoding: 'utf8' }).stdout ?? ''))
const skip = BIN ? false : 'no local FFmpeg built with mmenc: write support (npm run build:ffmpeg)'

const framemd5 = (extra: string[]): string[] =>
  spawnSync(BIN!, ['-hide_banner', '-loglevel', 'error', ...extra, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 })
    .stdout.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())

test('FFmpeg writes and reads a sealed scratch file: frames equal, no plain bytes on disk, destroy ends reads', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-scratchff-'))
  setScratchRoot(() => dir)
  resetScratch()
  try {
    const src = ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=10', '-frames:v', '12']
    const file = await scratchPath('.nut')
    await scratchFfmpegWrite({ args: [...src, '-c:v', 'ffv1'], dst: file, ext: 'nut', bin: BIN })
    assert.ok(existsSync(file))
    assert.ok(!existsSync(`${file}.part`))
    assert.equal(readFileSync(file).subarray(0, 6).toString(), 'MMENC2', 'sealed on disk')
    const out = await scratchFfmpegRead({ files: [file], bin: BIN!, args: ([i]) => [...i, '-f', 'framemd5', '-'] })
    const got = out.toString().split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
    const want = framemd5(src)
    assert.equal(got.length, 12)
    assert.deepEqual(got, want, 'lossless FFV1 through scratch gives the same frames')
    await destroyScratch()
    await assert.rejects(scratchFfmpegRead({ files: [file], bin: BIN!, args: ([i]) => [...i, '-f', 'null', '-'] }), /closed|gone/)
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})
