// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { encryptChunked, fileKey } from '../src/main/chunked'

// The self-built FFmpeg's `mmenc:` protocol (scripts/ffmpeg/patches/mmencproto.c): decrypts MMENC2 in the FFmpeg
// process with the per-file key delivered through an inherited descriptor. Needs a binary built with the patch.
const root = process.cwd()
const CANDIDATES = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe'].map((p) => path.join(root, p))
const BIN = CANDIDATES.find((p) => existsSync(p) && /\bmmenc\b/.test(spawnSync(p, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout ?? ''))
const skip = BIN ? false : 'no local FFmpeg built with the mmenc: protocol (npm run build:ffmpeg)'

interface Run {
  code: number | null
  out: string
  err: string
}

/** Runs FFmpeg with `-mmenc_keyfd 3`; `key` (when given) is written to the inherited fourth stdio pipe. */
function run(args: string[], key: Buffer | null): Promise<Run> {
  return new Promise((resolve, reject) => {
    const p = spawn(BIN!, ['-hide_banner', '-nostdin', ...args], { stdio: ['ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true })
    let out = ''
    let err = ''
    p.stdout!.on('data', (d) => (out += d))
    p.stderr!.on('data', (d) => (err += d))
    const k = p.stdio[3] as NodeJS.WritableStream
    k.on('error', () => undefined)
    if (key) k.end(key)
    else k.end()
    p.on('error', reject)
    p.on('close', (code) => resolve({ code, out, err }))
  })
}

const md5Args = (input: string[]): string[] => [...input, '-map', '0:a', '-c', 'copy', '-f', 'md5', '-']

function setup(chunkLog2 = 12): { dir: string; plain: Buffer; enc: Buffer; key: Buffer; plainFile: string; encFile: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-'))
  const wav = spawnSync(BIN!, ['-hide_banner', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'], {
    maxBuffer: 1 << 26
  })
  assert.equal(wav.status, 0)
  const plain = wav.stdout
  const domainKey = randomBytes(32)
  const enc = encryptChunked(domainKey, randomBytes(16), plain, chunkLog2)
  const key = fileKey(domainKey, enc.subarray(24, 40))
  const plainFile = path.join(dir, 'plain.wav')
  const encFile = path.join(dir, 'a.mmenc')
  writeFileSync(plainFile, plain)
  writeFileSync(encFile, enc)
  return { dir, plain, enc, key, plainFile, encFile }
}

const protoArgs = (file: string): string[] => ['-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', '3', '-i', `mmenc:${file}`]

test('mmenc: decodes an MMENC2 file to the same bytes as the plain file (many chunks, seekable)', { skip }, async () => {
  const s = setup()
  try {
    const want = await run(md5Args(['-i', s.plainFile]), null)
    assert.equal(want.code, 0, want.err)
    const got = await run(md5Args(protoArgs(s.encFile)), s.key)
    assert.equal(got.code, 0, got.err)
    assert.match(want.out, /MD5=[0-9a-f]{32}/)
    assert.equal(got.out, want.out)
  } finally {
    rmSync(s.dir, { recursive: true, force: true })
  }
})

test('mmenc: a wrong key, a missing key, a changed byte and a truncated file all fail', { skip }, async () => {
  const s = setup()
  try {
    const wrong = await run(md5Args(protoArgs(s.encFile)), randomBytes(32))
    assert.notEqual(wrong.code, 0)
    const none = await run(md5Args(protoArgs(s.encFile)), null)
    assert.notEqual(none.code, 0)
    const noOption = await run(md5Args(['-protocol_whitelist', 'mmenc,file', '-i', `mmenc:${s.encFile}`]), s.key)
    assert.notEqual(noOption.code, 0)

    const flipped = Buffer.from(s.enc)
    flipped[flipped.length >> 1] ^= 1
    const flippedFile = path.join(s.dir, 'flipped.mmenc')
    writeFileSync(flippedFile, flipped)
    const want = await run(md5Args(['-i', s.plainFile]), null)
    const f = await run(md5Args(protoArgs(flippedFile)), s.key)
    // The demuxer may swallow the read error and exit 0 on what it got; the damaged data must never come out as the original.
    assert.ok(f.code !== 0 || f.out !== want.out, 'a changed byte must not decode to the original')

    const cutFile = path.join(s.dir, 'cut.mmenc')
    writeFileSync(cutFile, s.enc.subarray(0, 48 + (4096 + 16) * 3)) // cut at a chunk boundary: the last-chunk flag fails
    const c = await run(md5Args(protoArgs(cutFile)), s.key)
    assert.ok(c.code !== 0 || c.out !== want.out, 'a file cut at a chunk boundary must not decode to the original')
    assert.equal(readFileSync(s.encFile).length, s.enc.length)
  } finally {
    rmSync(s.dir, { recursive: true, force: true })
  }
})

test('mmenc: nothing but file and mmenc is reachable, and the key is not in the argument list', { skip }, async () => {
  const s = setup()
  try {
    // The inner open is forced to `file:`; a URL inside the path is just a missing file.
    const net = await run(md5Args(protoArgs('http://127.0.0.1:9/x')), s.key)
    assert.notEqual(net.code, 0)
    const args = protoArgs(s.encFile).join(' ')
    assert.ok(!args.includes(s.key.toString('hex')))
    assert.ok(!args.includes(s.key.toString('base64')))
  } finally {
    rmSync(s.dir, { recursive: true, force: true })
  }
})
