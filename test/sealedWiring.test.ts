import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { EncryptedReader, MAGIC2 } from '../src/main/chunked'
import type { ConvertContext } from '../src/main/convert'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { ProtectedStreamRegistry } from '../src/main/protectedStreams'
import { isSealedFile, withoutFaststart, type SealedTarget } from '../src/main/sealedOutput'
import { DEFAULT_CONVERT, type ConvertSettings, type ConvertSource } from '../src/shared/convert'
import { CPU_ENCODER } from '../src/shared/perf'

// convert.ts reaches the image worker through the app bundler; the opt-in electron/worker stubs make it loadable here.
process.env.MM_STUB_USERDATA ??= path.join(tmpdir(), 'mm-sealwire-userdata')
const { convertOne } = await import('../src/main/convert')

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16).toString('hex')
const MARKER = 'MM-WIRING-MARKER-91c3'
let root = ''
let stage = ''
let src = ''
const registry = new ProtectedStreamRegistry((f) => EncryptedReader.open(f, () => KEY))

/** A target whose key can be taken away after `n` reads (a lock) and whose streams are the real loopback registry. */
const target = (opts: { lockAfter?: number } = {}): SealedTarget => {
  let reads = 0
  return {
    domain: DOMAIN,
    key: () => (opts.lockAfter !== undefined && ++reads > opts.lockAfter ? null : KEY),
    readable: async (file, fn) => {
      const lease = await registry.issue(file, DOMAIN, path.extname(file))
      try {
        return await fn(lease.url)
      } finally {
        lease.release()
      }
    }
  }
}

const ctx = (sealed?: SealedTarget): ConvertContext => ({ encoder: CPU_ENCODER, threads: 2, hwDecode: false, sealed })
const settings = (over: Partial<ConvertSettings>): ConvertSettings => ({ ...DEFAULT_CONVERT, ...over })
const source = (p: string, kind: ConvertSource['kind'] = 'video'): ConvertSource => ({ id: 'x', path: p, name: path.basename(p), kind, naturalDuration: 2, width: 320, height: 240, hasAudio: true })

/** Every file in the staging folder at this moment is MMENC2 and none holds the plaintext marker. */
const audit = (): string[] => {
  const bad: string[] = []
  for (const f of readdirSync(stage)) {
    let b: Buffer
    try {
      b = readFileSync(path.join(stage, f))
    } catch {
      continue
    }
    // A `.part` is created empty and gets its header an instant later: no bytes yet is not plaintext.
    if (b.length === 0) continue
    if (!b.subarray(0, MAGIC2.length).equals(MAGIC2) || b.includes(MARKER)) bad.push(f)
  }
  return bad
}

/** Polls staging while `work` runs and collects every plain file ever seen there. */
async function watched(work: () => Promise<unknown>): Promise<string[]> {
  const seen = new Set<string>()
  const t = setInterval(() => audit().forEach((f) => seen.add(f)), 3)
  try {
    await work().catch(() => {})
  } finally {
    clearInterval(t)
  }
  audit().forEach((f) => seen.add(f))
  return [...seen]
}

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'mm-sealwire-'))
  stage = path.join(root, 'staging')
  await mkdir(stage)
  src = path.join(root, 'in.mkv')
  const r = spawnSync(FFMPEG, ['-hide_banner', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-metadata', `comment=${MARKER}`, '-y', src])
  assert.equal(r.status, 0, String(r.stderr))
})
after(async () => {
  registry.revokeAll()
  await rm(root, { recursive: true, force: true })
})

test('withoutFaststart drops only the faststart flag pair', () => {
  assert.deepEqual(withoutFaststart(['-c:v', 'x', '-movflags', '+faststart', 'o.mp4']), ['-c:v', 'x', 'o.mp4'])
  assert.deepEqual(withoutFaststart(['-movflags', 'frag_keyframe', 'o.mp4']), ['-movflags', 'frag_keyframe', 'o.mp4'])
})

test('cp1 convert: a video into a protected folder is sealed under its final name; staging never holds a plain file', async () => {
  const out = path.join(stage, 'a.mp4')
  let note: string | undefined
  const plain = await watched(async () => {
    note = await convertOne(source(src), out, settings({ op: 'videoToMp4' }), ctx(target()), new AbortController().signal)
  })
  assert.deepEqual(plain, [], `plain files seen in staging: ${plain.join(', ')}`)
  assert.equal(note, undefined)
  assert.ok(await isSealedFile(out))
  assert.deepEqual(readdirSync(stage).filter((f) => /\.part/.test(f)), [])
  // Reads back through the loopback stream (the Library item plays this way).
  const info = await target().readable(out, (url) => probeMedia(url))
  assert.ok((info.duration ?? 0) > 1.5 && info.hasVideo && info.hasAudio, `probe ${JSON.stringify(info)}`)
})

test('cp1 convert: audio extraction (m4a) and a picture are sealed too', async () => {
  const a = path.join(stage, 'b.m4a')
  await convertOne(source(src), a, settings({ op: 'extractAudio', audioFormat: 'm4a', audioCopy: false }), ctx(target()), new AbortController().signal)
  assert.ok(await isSealedFile(a))
  const img = path.join(root, 'p.png')
  await sharp({ create: { width: 64, height: 48, channels: 3, background: '#336699' } }).png().toFile(img)
  const out = path.join(stage, 'p-out.png')
  await convertOne(source(img, 'image'), out, settings({ op: 'imageConvert', imageFormat: 'png', maxWidth: null, maxHeight: null }), ctx(target()), new AbortController().signal)
  assert.ok(await isSealedFile(out))
  const reader = await EncryptedReader.open(out, () => KEY)
  const m = await sharp(await reader.read(0, reader.size - 1)).metadata()
  await reader.close()
  assert.equal(m.width, 64)
  assert.deepEqual(audit(), [])
})

test('cp1 convert: a GIF is written sealed (the muxer never seeks back) and reads back', async () => {
  const out = path.join(stage, 'c.gif')
  let note: string | undefined
  const plain = await watched(async () => {
    note = await convertOne(source(src), out, settings({ op: 'videoToGif' }), ctx(target()), new AbortController().signal)
  })
  assert.deepEqual(plain, [], `plain files seen in staging: ${plain.join(', ')}`)
  assert.equal(note, undefined)
  assert.ok(await isSealedFile(out))
  const info = await target().readable(out, (url) => probeMedia(url))
  assert.ok(info.hasVideo, `probe ${JSON.stringify(info)}`)
  await rm(out)
})

test('cp1 convert: a format that needs a seekable file (WAV) stays on the restricted staging path with a visible note', async () => {
  const out = path.join(stage, 'c.wav')
  const note = await convertOne(source(src), out, settings({ op: 'extractAudio', audioFormat: 'wav', audioCopy: false }), ctx(target()), new AbortController().signal)
  assert.match(note ?? '', /seekable/)
  assert.ok(existsSync(out) && !(await isSealedFile(out)), 'the wav is the declared plain staging fallback')
  await rm(out)
})

test('cp3 convert: cancel leaves no output and no .part', async () => {
  const out = path.join(stage, 'cancel.mp4')
  const ac = new AbortController()
  setTimeout(() => ac.abort(), 20)
  await assert.rejects(convertOne(source(src), out, settings({ op: 'videoToMp4' }), ctx(target()), ac.signal))
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('cancel')), [])
})

test('cp3 convert: a lock during the run fails it and leaves no output', async () => {
  const out = path.join(stage, 'lock.mp4')
  // Key reads: 1 at start, then the check once FFmpeg is done: the area is locked by then.
  await assert.rejects(convertOne(source(src), out, settings({ op: 'videoToMp4' }), ctx(target({ lockAfter: 1 })), new AbortController().signal), /locked/)
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('lock')), [])
})

test('cp3 convert: already locked before the run writes nothing', async () => {
  const out = path.join(stage, 'pre.mp4')
  await assert.rejects(convertOne(source(src), out, settings({ op: 'videoToMp4' }), ctx(target({ lockAfter: 0 })), new AbortController().signal), /locked/)
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('pre')), [])
})
