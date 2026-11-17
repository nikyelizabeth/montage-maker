import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { destroyScratch, resetScratch, scratchFfmpegRead, scratchFfmpegWrite, scratchPath, scratchReadable, scratchRouting, setScratchRoot } from '../src/main/scratch'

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

test('scratchRouting: the intermediate is written sealed (faststart dropped), read through a loopback stream, other outputs stay plain; destroy revokes', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-scratchrt-'))
  setScratchRoot(() => dir)
  resetScratch()
  try {
    const src = ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=10', '-frames:v', '12']
    const part = await scratchPath('.mov')
    const plainOut = path.join(dir, 'plain.mkv')
    const plainCalls: string[][] = []
    const route = scratchRouting(part, dir, async (a) => void plainCalls.push(a), BIN)
    assert.equal(route.isSealedDst(part), true)
    assert.equal(route.isSealedDst(plainOut), false)
    // `-movflags +faststart` (containerArgs) must not reach a sealed file: it would seek back.
    await route.run([...src, '-c:v', 'ffv1', '-movflags', '+faststart', part])
    await route.run(['-i', 'x', plainOut])
    assert.deepEqual(plainCalls, [['-i', 'x', plainOut]])
    assert.equal(readFileSync(part).subarray(0, 6).toString(), 'MMENC2', 'sealed on disk')
    assert.ok(!existsSync(`${part}.part`))
    // Read back through a loopback stream: same frames as the plain source, and the bytes served are not MMENC2.
    const got = await route.read(part, async (url) => {
      assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\//)
      const head = Buffer.from(await (await fetch(url, { headers: { range: 'bytes=0-15' } })).arrayBuffer())
      assert.notEqual(head.subarray(0, 6).toString(), 'MMENC2')
      // Async spawn: the loopback server lives in this process, so a blocking spawnSync would deadlock it.
      const out = await new Promise<string>((resolve, reject) => {
        const p = spawn(BIN!, ['-hide_banner', '-loglevel', 'error', '-i', url, '-f', 'framemd5', '-'])
        let s = ''
        p.stdout.on('data', (c: Buffer) => (s += c))
        p.on('error', reject)
        p.on('close', (code) => (code === 0 ? resolve(s) : reject(new Error(`ffmpeg exited ${code}`))))
      })
      return out.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
    })
    assert.deepEqual(got, framemd5(src))
    // A lock mid-read (destroy) fails the read.
    await assert.rejects(route.read(part, async () => { await destroyScratch() }), /closed|locked/i)
    await assert.rejects(scratchReadable(part, async () => 1), /closed/)
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})
