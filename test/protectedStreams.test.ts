import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { EncryptedReader, decryptFile, encryptChunked } from '../src/main/chunked'
import { FFMPEG, runFfmpeg, runFfmpegBuffer, probeMedia } from '../src/main/ffmpeg'
import { registerProtectedAccess } from '../src/main/protectedPaths'
import { ProtectedStreamRegistry } from '../src/main/protectedStreams'

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16)
const DOMAIN_HEX = DOMAIN.toString('hex')
const keyFor = (d: Buffer): Buffer | null => (d.equals(DOMAIN) && !locked ? KEY : null)
let locked = false
const MARKER = 'MM-LEAK-MARKER-7f3a9c'

let root = ''
let realTmp: string | undefined
let tmpDir = ''
const registry = new ProtectedStreamRegistry((file) => EncryptedReader.open(file, keyFor))
const files = new Map<string, string>()
/** When set, `local` behaves like the old path: a decrypted copy under TEMP. */
let legacyStaging = false

const ID_MOOV_END = '11111111-1111-4111-8111-111111111111'
const ID_FASTSTART = '22222222-2222-4222-8222-222222222222'
const ID_LONG = '33333333-3333-4333-8333-333333333333'

function makeClip(name: string, secs: number, extra: string[] = []): string {
  const out = path.join(root, name)
  execFileSync(
    FFMPEG,
    ['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=size=320x240:rate=25:duration=${secs}`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-metadata', `comment=${MARKER}`, ...extra, out],
    { stdio: 'ignore' }
  )
  return out
}

async function protect(id: string, plain: string): Promise<void> {
  const enc = path.join(root, `${id}.mmenc`)
  await writeFile(enc, encryptChunked(KEY, DOMAIN, await readFile(plain), 16))
  files.set(id, enc)
}

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'mm-pstream-'))
  tmpDir = path.join(root, 'tmp')
  await mkdir(tmpDir)
  realTmp = process.env['TEMP']
  await protect(ID_MOOV_END, makeClip('a.mp4', 2))
  await protect(ID_FASTSTART, makeClip('b.mp4', 2, ['-movflags', 'faststart']))
  await protect(ID_LONG, makeClip('c.mp4', 8))
  process.env['TEMP'] = tmpDir
  process.env['TMP'] = tmpDir
  registerProtectedAccess({
    local: async (p, _signal, opts) => {
      const id = /^mmlib:([0-9a-f-]{36})/.exec(p)![1]
      const file = files.get(id)!
      if (opts?.stream && !legacyStaging) {
        const lease = await registry.issue(file, DOMAIN_HEX, opts.ext)
        return { file: lease.url, release: lease.release, revoked: lease.revoked }
      }
      const dst = path.join(tmpDir, 'staging', `${id}.mp4`)
      await mkdir(path.dirname(dst), { recursive: true })
      await decryptFile(file, dst, keyFor)
      return { file: dst, release: () => {} }
    },
    buffer: async () => Buffer.alloc(0),
    stat: async () => null
  })
})

after(async () => {
  if (realTmp === undefined) delete process.env['TEMP']
  else process.env['TEMP'] = realTmp
  delete process.env['TMP']
  registry.revokeAll()
  await rm(root, { recursive: true, force: true })
})

/** Every file under `dir` whose bytes contain the marker. */
function scan(dir: string): string[] {
  const hits: string[] = []
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name)
      if (e.isDirectory()) walk(f)
      else if (statSync(f).size < 64 << 20 && readFileSync(f).includes(MARKER)) hits.push(f)
    }
  }
  walk(dir)
  return hits
}

test('registry: token, range, 404, lock stops serving', async () => {
  const lease = await registry.issue(files.get(ID_FASTSTART)!, DOMAIN_HEX, '.mp4')
  const plain = readFileSync(path.join(root, 'b.mp4'))
  const head = await fetch(lease.url, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(Number(head.headers.get('content-length')), plain.length)
  const part = await fetch(lease.url, { headers: { range: 'bytes=100-199' } })
  assert.equal(part.status, 206)
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), plain.subarray(100, 200))
  const tail = await fetch(lease.url, { headers: { range: 'bytes=-50' } })
  assert.deepEqual(Buffer.from(await tail.arrayBuffer()), plain.subarray(plain.length - 50))
  assert.equal((await fetch(lease.url, { headers: { range: `bytes=${plain.length + 5}-` } })).status, 416)
  const wrong = lease.url.replace(/[0-9a-f]{48}/, '0'.repeat(48))
  assert.equal((await fetch(wrong)).status, 404)

  const before = registry.bytesServed
  registry.revokeDomain(DOMAIN_HEX)
  assert.equal(lease.revoked(), true)
  await assert.rejects(fetch(lease.url)) // the server is gone with its last stream
  assert.equal(registry.bytesServed, before)
  assert.equal(registry.active, 0)
  assert.equal(registry.port, null)
})

test('registry: a response cut by a lock never completes', async () => {
  const lease = await registry.issue(files.get(ID_LONG)!, DOMAIN_HEX, '.mp4')
  const res = await fetch(lease.url)
  const rd = res.body!.getReader()
  await rd.read()
  registry.revokeDomain(DOMAIN_HEX)
  const total = Number(res.headers.get('content-length'))
  let got = 0
  await (async () => {
    for (;;) {
      const { done, value } = await rd.read()
      if (done) break
      got += value.length
    }
  })().catch(() => {})
  assert.ok(got < total, `served ${got} of ${total} after the lock`)
})

test('ffmpeg decodes moov-at-end and faststart clips through the stream', async () => {
  for (const [id, name] of [[ID_MOOV_END, 'a'], [ID_FASTSTART, 'b']] as const) {
    const before = registry.bytesServed
    await runFfmpeg(['-i', `mmlib:${id}.mp4`, '-f', 'null', '-'])
    assert.ok(registry.bytesServed - before > 1000, `${name}: bytes served`)
  }
  const info = await probeMedia(`mmlib:${ID_MOOV_END}.mp4`)
  assert.equal(info.width, 320)
  assert.equal(info.hasVideo, true)
  assert.equal(registry.active, 0, 'leases released')
})

test('a lock in the middle of a job fails it and leaves no output', async () => {
  const out = path.join(root, 'locked-out.mkv')
  const job = runFfmpeg(['-re', '-i', `mmlib:${ID_LONG}.mp4`, '-c:v', 'mpeg4', out])
  const stop = (async () => {
    for (let i = 0; i < 100 && registry.active === 0; i++) await new Promise((r) => setTimeout(r, 50))
    await new Promise((r) => setTimeout(r, 800))
    registry.revokeDomain(DOMAIN_HEX)
  })()
  await assert.rejects(job)
  await stop
  assert.equal(existsSync(out), false, 'output removed')
})

test('leak: no marker bytes under TEMP while streaming; the staging path is caught by the same scan', async () => {
  legacyStaging = false
  await runFfmpeg(['-i', `mmlib:${ID_MOOV_END}.mp4`, '-f', 'null', '-'])
  await probeMedia(`mmlib:${ID_FASTSTART}.mp4`)
  const out = path.join(root, 'converted.mkv')
  await runFfmpeg(['-i', `mmlib:${ID_FASTSTART}.mp4`, '-c:v', 'mpeg4', out])
  assert.deepEqual(scan(tmpDir), [], 'streams leave nothing under TEMP')

  legacyStaging = true
  try {
    await runFfmpeg(['-i', `mmlib:${ID_MOOV_END}.mp4`, '-f', 'null', '-'])
    assert.ok(scan(tmpDir).length > 0, 'the old copy path is detected by the scan')
  } finally {
    legacyStaging = false
  }
})

test('runFfmpegBuffer: a protected frame comes back on stdout with no plaintext file under TEMP', async () => {
  legacyStaging = false
  await rm(path.join(tmpDir, 'staging'), { recursive: true, force: true }) // left by the deliberate legacy check above
  const jpeg = await runFfmpegBuffer(['-ss', '1', '-i', `mmlib:${ID_MOOV_END}.mp4`, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'])
  assert.equal(jpeg[0], 0xff)
  assert.equal(jpeg[1], 0xd8)
  const pcm = await runFfmpegBuffer(['-f', 'lavfi', '-i', 'sine=d=1', '-f', 's16le', 'pipe:1'])
  assert.ok(pcm.length > 1000)
  await assert.rejects(() => runFfmpegBuffer(['-i', `mmlib:${ID_MOOV_END}.mp4`, '-f', 'mjpeg', 'pipe:1'], { maxBytes: 100 }), /larger than allowed/)
  assert.deepEqual(scan(tmpDir), [], 'nothing under TEMP')
})
