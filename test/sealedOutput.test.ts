import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { decryptFile } from '../src/main/chunked'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { runFfmpegSealed, sealedContainer } from '../src/main/sealedOutput'

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16)
const MARKER = 'MM-LEAK-MARKER-5b21d0'
let root = ''
let outDir = ''
const SRC = ['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', '-metadata', `comment=${MARKER}`]
const run = (dst: string, extra: Partial<Parameters<typeof runFfmpegSealed>[0]> = {}, args = SRC) =>
  runFfmpegSealed({ args, dst, domainKey: KEY, domain: DOMAIN, ...extra })

/** Every file under the output folder holds no plaintext marker and nothing but encrypted names. */
const scan = (): string[] => readdirSync(outDir)
const noPlain = (): void => {
  for (const f of scan()) assert.ok(!readFileSync(path.join(outDir, f)).includes(MARKER), `${f} holds plaintext`)
}

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'mm-sealed-'))
  outDir = path.join(root, 'out')
  await (await import('node:fs/promises')).mkdir(outDir)
})
after(async () => {
  await rm(root, { recursive: true, force: true })
})

const topBoxes = (b: Buffer): string[] => {
  const names: string[] = []
  for (let p = 0; p + 8 <= b.length; ) {
    const size = b.readUInt32BE(p)
    names.push(b.toString('latin1', p + 4, p + 8))
    if (size < 8) break
    p += size
  }
  return names
}

for (const ext of ['mkv', 'ts', 'mp4']) {
  test(`cp1: ${ext} is sealed, decrypts and ffprobe reads it; no plain file`, async () => {
    const dst = path.join(outDir, `a.${ext}`)
    await run(dst)
    assert.deepEqual(scan().filter((f) => f.endsWith('.part')), [])
    noPlain()
    const plain = path.join(root, `dec.${ext}`)
    await decryptFile(dst, plain, () => KEY)
    const info = await probeMedia(plain)
    assert.ok((info.duration ?? 0) > 1.5, `duration ${info.duration}`)
    if (ext === 'mp4') {
      const boxes = topBoxes(readFileSync(plain))
      assert.ok(boxes.indexOf('moov') >= 0 && boxes.indexOf('moov') < boxes.indexOf('moof'), `moov first: ${boxes.join(',')}`)
    }
  })
}

// Preview proxies of protected items (proxies.ts): the cache file is named `<key>.<ext>.mmenc`, so the container comes from `ext`.
for (const [ext, args] of [
  ['mp4', ['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-metadata', `comment=${MARKER}`]],
  ['m4a', ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:a', 'aac', '-metadata', `comment=${MARKER}`]]
  // Alpha-motion WebM is not here: a piped WebM probes with no duration (null), so it keeps the staging route (SECURITY.md).
] as const) {
  test(`preview proxy: ${ext} cache file (x.${ext}.mmenc) is sealed, readable, duration known, no plain file`, async () => {
    const dst = path.join(outDir, `proxy.${ext}.mmenc`)
    await run(dst, { ext }, [...args])
    assert.deepEqual(scan().filter((f) => f.endsWith('.part')), [])
    noPlain()
    const plain = path.join(root, `proxy-dec.${ext}`)
    await decryptFile(dst, plain, () => KEY)
    const info = await probeMedia(plain)
    assert.ok((info.duration ?? 0) > 1.5, `${ext} duration ${info.duration}`)
  })
}

test('cp1: audio (flac) is sealed; streamed WAV is refused (header has no length)', async () => {
  assert.equal(sealedContainer('wav'), null)
  for (const ext of ['flac']) {
    const dst = path.join(outDir, `s.${ext}`)
    await run(dst, {}, ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=1'])
    const plain = path.join(root, `s-dec.${ext}`)
    await decryptFile(dst, plain, () => KEY)
    // Streamed FLAC has no total-sample count in its header: it must still be readable (audio stream found).
    const p = await probeMedia(plain)
    assert.ok(p.hasAudio, 'flac not readable')
  }
})

test('cp2: classic faststart cannot go to a pipe (why a protected MP4 is fragmented, moov first)', () => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-v', 'error', ...SRC, '-movflags', 'faststart', '-f', 'mp4', 'pipe:1'], { encoding: 'buffer' })
  assert.notEqual(r.status, 0, 'ffmpeg wrote classic faststart MP4 to a pipe')
})

test('cp2: formats that need a seekable file are refused, not written plain', async () => {
  assert.equal(sealedContainer('avi'), null)
  await assert.rejects(run(path.join(outDir, 'x.avi')), /seekable/)
  assert.deepEqual(scan().filter((f) => f.startsWith('x.')), [])
})

test('cp3: failed FFmpeg leaves no .part and no output', async () => {
  await assert.rejects(run(path.join(outDir, 'bad.mkv'), {}, ['-i', path.join(root, 'nope.mp4'), '-c', 'copy']), /ffmpeg exited/)
  assert.deepEqual(scan().filter((f) => f.startsWith('bad.')), [])
})

test('cp3: cancel mid-run leaves no .part and no output', async () => {
  const ac = new AbortController()
  const p = run(path.join(outDir, 'cancel.mkv'), { signal: ac.signal }, ['-re', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=30', '-c:v', 'libx264'])
  setTimeout(() => ac.abort(), 700)
  await assert.rejects(p, /cancelled/)
  assert.deepEqual(scan().filter((f) => f.startsWith('cancel.')), [])
})

test('cp3: a lock during the run fails it and leaves nothing', async () => {
  let locked = false
  const p = run(path.join(outDir, 'lock.mkv'), { locked: () => locked })
  locked = true
  await assert.rejects(p, /locked/)
  assert.deepEqual(scan().filter((f) => f.startsWith('lock.')), [])
})

test('no plaintext anywhere in the output folder after all runs', () => {
  noPlain()
  void writeFile
})
