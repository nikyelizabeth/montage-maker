// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { encryptChunked, fileKey } from '../src/main/chunked'
import { deliverKeys, issueMmenc, keyStdio, mmencLiveCount, mmencUsable, revokeMmencDomain, type MmencLease } from '../src/main/mmencInput'
import { localArgs, registerProtectedAccess } from '../src/main/protectedPaths'

// The mmenc: input path of FFmpeg launches: key delivery by inherited pipes, lock kills the reader, fallbacks.
const root = process.cwd()
const BIN = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe']
  .map((p) => path.join(root, p))
  .find((p) => existsSync(p) && /\bmmenc\b/.test(spawnSync(p, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout ?? ''))
const skip = BIN ? false : 'no local FFmpeg built with the mmenc: protocol (npm run build:ffmpeg)'

interface Fixture {
  dir: string
  file: string
  key: Buffer
  plainFile: string
  domain: string
}

function fixture(dir: string, name: string, seconds: number): Fixture {
  const wav = spawnSync(BIN!, ['-hide_banner', '-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`, '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'], { maxBuffer: 1 << 26 })
  assert.equal(wav.status, 0)
  const domainKey = randomBytes(32)
  const enc = encryptChunked(domainKey, randomBytes(16), wav.stdout, 12)
  const file = path.join(dir, `${name}.mmenc`)
  const plainFile = path.join(dir, `${name}.wav`)
  writeFileSync(file, enc)
  writeFileSync(plainFile, wav.stdout)
  return { dir, file, plainFile, key: fileKey(domainKey, enc.subarray(24, 40)), domain: 'aa'.repeat(16) }
}

const lease = (f: Fixture, domain = f.domain): MmencLease => issueMmenc({ file: f.file, domain, key: () => Buffer.from(f.key) })

function run(args: string[], leases: MmencLease[]): Promise<{ code: number | null; signal: NodeJS.Signals | null; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(BIN!, ['-hide_banner', '-nostdin', ...args], { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'pipe'], leases) })
    let out = ''
    let err = ''
    p.stdout!.on('data', (d) => (out += d))
    p.stderr!.on('data', (d) => (err += d))
    deliverKeys(p, leases)
    p.on('error', reject)
    p.on('close', (code, signal) => resolve({ code, signal, out, err }))
  })
}

const md5 = ['-map', '0:a', '-c', 'copy', '-f', 'md5', '-']
const mmArgs = (f: Fixture, fd: number): string[] => ['-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', String(fd), '-i', `mmenc:${f.file}`]

test('probe is functional: true for the patched binary, false for a missing one or MM_MMENC=0', { skip }, async () => {
  assert.equal(await mmencUsable(BIN!), true)
  assert.equal(await mmencUsable(path.join(tmpdir(), 'no-such-ffmpeg.exe')), false)
  process.env['MM_MMENC'] = '0'
  try {
    assert.equal(await mmencUsable(BIN!), false)
  } finally {
    delete process.env['MM_MMENC']
  }
})

test('two mmenc inputs get their own keys on fd 3 and fd 4 and decode like the plain files', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-in-'))
  try {
    const a = fixture(dir, 'a', 2)
    const b = fixture(dir, 'b', 3)
    const la = lease(a)
    const lb = lease(b)
    const want = await run(['-i', a.plainFile, '-i', b.plainFile, '-map', '0:a', '-map', '1:a', '-c', 'copy', '-f', 'md5', '-'], [])
    const got = await run([...mmArgs(a, 3), ...mmArgs(b, 4), '-map', '0:a', '-map', '1:a', '-c', 'copy', '-f', 'md5', '-'], [la, lb])
    assert.equal(want.code, 0, want.err)
    assert.equal(got.code, 0, got.err)
    assert.match(got.out, /MD5=[0-9a-f]{32}/)
    assert.equal(got.out, want.out)
    la.release()
    lb.release()
    assert.equal(mmencLiveCount(), 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a wrong key fails the job and an unwritable key pipe leaves no unhandled error', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-in-'))
  try {
    const a = fixture(dir, 'a', 1)
    const bad = issueMmenc({ file: a.file, domain: a.domain, key: () => randomBytes(32) })
    const r = await run([...mmArgs(a, 3), ...md5], [bad])
    assert.notEqual(r.code, 0)
    const throws = issueMmenc({
      file: a.file,
      domain: a.domain,
      key: () => {
        throw new Error('locked')
      }
    })
    const r2 = await run([...mmArgs(a, 3), ...md5], [throws])
    assert.notEqual(r2.code, 0)
    bad.release()
    throws.release()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('locking the area kills the reading FFmpeg and revoked() is already true when it exits', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-in-'))
  try {
    const a = fixture(dir, 'a', 20)
    const l = lease(a)
    // `-re` makes the job take about 20 s, so the lock lands mid-run.
    const job = run(['-re', ...mmArgs(a, 3), '-map', '0:a', '-c', 'copy', '-f', 'null', '-'], [l])
    await new Promise((r) => setTimeout(r, 1500))
    assert.equal(l.revoked(), false)
    const t0 = Date.now()
    revokeMmencDomain(a.domain)
    assert.equal(l.revoked(), true)
    const r = await job
    assert.ok(Date.now() - t0 < 5000, 'the process stopped promptly')
    assert.ok(r.code !== 0, 'killed, not a clean exit')
    l.release()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('ffprobe probes a protected item through mmenc: with no HTTP stream, file given positionally', { skip }, async () => {
  const probeBin = path.join(path.dirname(BIN!), 'ffprobe.exe')
  assert.equal(await mmencUsable(probeBin), true, 'the ffprobe functional probe passes')
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-in-'))
  try {
    const a = fixture(dir, 'a', 2)
    let streamAsked = 0
    let mmencAsked = 0
    registerProtectedAccess({
      local: async (_p, _s, o) => {
        if (o?.stream && !o.mmenc) streamAsked++
        if (o?.mmenc) mmencAsked++
        assert.ok(o?.mmenc, 'ffprobe opted in to mmenc')
        const l = lease(a)
        return { file: 'unused', release: l.release, revoked: l.revoked, mmenc: l }
      },
      buffer: async () => Buffer.alloc(0),
      stat: async () => null
    })
    const { runCapture } = await import('../src/main/ffmpeg')
    const out = await runCapture(probeBin, ['-v', 'error', '-show_entries', 'format=format_name:stream=codec_name,duration', '-of', 'json', 'mmlib:11111111-1111-1111-1111-111111111111.wav'])
    const json = JSON.parse(out) as { format: { format_name: string }; streams: { codec_name: string }[] }
    assert.equal(json.format.format_name, 'wav')
    assert.equal(json.streams[0].codec_name, 'pcm_s16le')
    assert.equal(streamAsked, 0, 'no loopback stream was requested')
    assert.equal(mmencAsked, 1)
    assert.equal(mmencLiveCount(), 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('localArgs puts the key in neither argv nor the lease object, one fd per input, HTTP/plain inputs untouched', async () => {
  const key = randomBytes(32)
  const made: MmencLease[] = []
  registerProtectedAccess({
    local: async (p, _s, o) => {
      assert.equal(o?.mmenc, true)
      const l = issueMmenc({ file: `C:\\lib\\objects\\${p.slice(6, 10)}.mmenc`, domain: 'bb'.repeat(16), key: () => Buffer.from(key) })
      made.push(l)
      return { file: 'unused', release: l.release, revoked: l.revoked, mmenc: l }
    },
    buffer: async () => Buffer.alloc(0),
    stat: async () => null
  })
  const id1 = 'mmlib:11111111-1111-1111-1111-111111111111.wav'
  const id2 = 'mmlib:22222222-2222-2222-2222-222222222222.mp4'
  const r = await localArgs(['-i', id1, '-i', 'plain.wav', '-i', id2, 'out.wav'], undefined, { mmenc: true })
  const joined = r.args.join(' ')
  assert.ok(!joined.includes(key.toString('hex')) && !joined.includes(key.toString('base64')))
  assert.ok(!JSON.stringify(r.mmenc).includes(key.toString('hex')) && !JSON.stringify(r.mmenc).includes(key.toString('base64')))
  assert.equal(r.mmenc.length, 2)
  assert.match(joined, /-mmenc_keyfd 3 -i mmenc:C:\\lib\\objects\\1111\.mmenc/)
  assert.match(joined, /-mmenc_keyfd 4 -i mmenc:C:\\lib\\objects\\2222\.mmenc/)
  assert.match(joined, /-i plain\.wav/)
  // The plain input still gets the local-only whitelist; no argument names a network protocol.
  assert.match(joined, /-protocol_whitelist file,pipe,crc,subfile,concat -i plain\.wav/)
  assert.ok(!/http/.test(joined))
  r.release()
  assert.equal(mmencLiveCount(), 0)
  // Without the opt-in no mmenc input is made (callers that cannot deliver keys keep the HTTP/copy path).
  registerProtectedAccess({
    local: async (_p, _s, o) => {
      assert.ok(!o?.mmenc)
      return { file: 'C:\\tmp\\x.wav', release: () => undefined }
    },
    buffer: async () => Buffer.alloc(0),
    stat: async () => null
  })
  const r2 = await localArgs(['-i', id1, 'o.wav'])
  assert.equal(r2.mmenc.length, 0)
})
