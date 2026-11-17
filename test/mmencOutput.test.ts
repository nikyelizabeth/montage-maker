// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { decryptChunked, fileKey, makeHeader } from '../src/main/chunked'
import { assertNoSeekBack, runFfmpegSealedSeekable, sequentialMuxerArgs } from '../src/main/mmencOutput'

test('only muxer setups that never seek back are offered', () => {
  for (const ext of ['mp4', 'mov', 'mkv', 'webm', 'nut', 'ts', 'flac']) assert.ok(sequentialMuxerArgs(ext), ext)
  for (const ext of ['avi', 'gif', 'wav', 'm4a', 'mxf', 'png']) assert.equal(sequentialMuxerArgs(ext), null, ext)
  assert.deepEqual(sequentialMuxerArgs('.MP4')?.args, ['-movflags', 'frag_keyframe+empty_moov+default_base_moof'])
  assert.deepEqual(sequentialMuxerArgs('webm')?.args, ['-live', '1'])
})

test('faststart is refused, not silently stripped', () => {
  assert.throws(() => assertNoSeekBack(['-i', 'a.mp4', '-movflags', '+faststart']), /faststart/)
  assert.throws(() => assertNoSeekBack(['-movflags', 'frag_keyframe+faststart']), /faststart/)
  assert.doesNotThrow(() => assertNoSeekBack(['-i', 'a.mp4', '-movflags', 'frag_keyframe+empty_moov']))
})

test('a container that needs a seekable file is refused before FFmpeg starts', async () => {
  await assert.rejects(
    runFfmpegSealedSeekable({ args: [], dst: path.join(tmpdir(), 'x.avi'), domain: randomBytes(16), key: () => randomBytes(32), bin: 'does-not-exist' }),
    /seekable output file/
  )
})

// Stub FFmpeg (node + script through the `bin`/`binArgs` seams): writes a sealed MMENC2 file to the `mmenc:` output
// and exits 0. MM_STUB_CUT=1 drops the final ("last"-flag) chunk, as mmencproto.c's close does after a refused seek.
const STUB = `
const { createCipheriv } = require('node:crypto')
const { writeFileSync } = require('node:fs')
const a = process.argv.slice(2)
const header = Buffer.from(a[a.indexOf('-mmenc_header') + 1], 'hex')
const out = a.find((x) => x.startsWith('mmenc:')).slice(6)
const got = []
const s = new (require('node:net').Socket)({ fd: Number(a[a.indexOf('-mmenc_keyfd') + 1]), readable: true, writable: false })
s.on('data', (d) => got.push(d))
s.on('end', () => write(Buffer.concat(got)))
function write(key) {
const chunk = 2 ** header[7]
const plain = Buffer.alloc(chunk * 2 + 100, 7)
const n = Math.ceil(plain.length / chunk)
const parts = [header]
for (let i = 0; i < n; i++) {
  const last = i === n - 1
  if (last && process.env.MM_STUB_CUT === '1') break
  const nonce = Buffer.alloc(12); header.subarray(40, 47).copy(nonce, 0); nonce.writeUInt32BE(i, 7); nonce[11] = last ? 1 : 0
  const c = createCipheriv('aes-256-gcm', key, nonce); c.setAAD(header)
  parts.push(c.update(plain.subarray(i * chunk, (i + 1) * chunk)), c.final(), c.getAuthTag())
}
writeFileSync(out, Buffer.concat(parts))
}
`

for (const cut of [false, true]) {
  test(`stub FFmpeg exiting 0 ${cut ? 'with the final chunk missing is refused, nothing left' : 'with a complete file is kept'}`, async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-stub-'))
    const stub = path.join(dir, 'stub.cjs')
    writeFileSync(stub, STUB)
    const domainKey = randomBytes(32)
    const dst = path.join(dir, 'out.mkv')
    const saved = process.env['MM_STUB_CUT']
    process.env['MM_STUB_CUT'] = cut ? '1' : '0'
    try {
      const run = runFfmpegSealedSeekable({
        bin: process.execPath,
        binArgs: [stub],
        args: [],
        dst,
        domain: randomBytes(16),
        key: (fileId) => fileKey(domainKey, fileId),
        chunkLog2: 10
      })
      if (cut) {
        await assert.rejects(run, /not written completely/)
        assert.deepEqual(readdirSync(dir), ['stub.cjs'])
      } else {
        await run
        assert.equal(decryptChunked(domainKey, readFileSync(dst)).length, 1024 * 2 + 100)
        assert.deepEqual(readdirSync(dir).sort(), ['out.mkv', 'stub.cjs'])
      }
    } finally {
      if (saved === undefined) delete process.env['MM_STUB_CUT']
      else process.env['MM_STUB_CUT'] = saved
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

// Needs a binary built with the write side of mmencproto.c (npm run build:ffmpeg).
const root = process.cwd()
const BIN = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe']
  .map((p) => path.join(root, p))
  .find((p) => {
    if (!existsSync(p) || !/\bmmenc\b/.test(spawnSync(p, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout ?? '')) return false
    const help = spawnSync(p, ['-hide_banner', '-h', 'protocol=mmenc'], { encoding: 'utf8' }).stdout ?? ''
    return /mmenc_header/.test(help) && /mmenc_keyfd/.test(help)
  })
const skip = BIN ? false : 'no local FFmpeg built with mmenc: write support (npm run build:ffmpeg)'

test('a seek-back muxer (classic mp4) fails and leaves no final file', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-seek-'))
  try {
    const part = path.join(dir, 'out.mp4.part')
    const domainKey = randomBytes(32)
    const header = makeHeader(randomBytes(16), 12)
    const code = await new Promise<number | null>((resolve, reject) => {
      const p = spawn(
        BIN!,
        ['-hide_banner', '-y', '-nostdin', '-protocol_whitelist', 'mmenc,file', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10', '-t', '1', '-c:v', 'mpeg4',
          '-f', 'mp4', '-mmenc_keyfd', '3', '-mmenc_header', header.raw.toString('hex'), `mmenc:${part}`],
        { stdio: ['ignore', 'ignore', 'ignore', 'pipe'] }
      )
      ;(p.stdio[3] as NodeJS.WritableStream).end(fileKey(domainKey, header.fileId))
      p.on('error', reject)
      p.on('close', resolve)
    })
    assert.notEqual(code, 0, 'classic mp4 needs to seek back and must fail')
    // The helper (runFfmpegSealedSeekable) renames only on success and removes the .part on failure; nothing else may exist.
    assert.deepEqual(readdirSync(dir).filter((n) => n !== 'out.mp4.part'), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

for (const ext of ['mp4', 'webm', 'mkv']) {
  test(`sealed output ${ext}: round trips, no plaintext marker on disk, no .part left`, { skip }, async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-out-'))
    try {
      const domainKey = randomBytes(32)
      const dst = path.join(dir, `out.${ext}`)
      const video = ext === 'mp4' ? ['-c:v', 'mpeg4'] : ['-c:v', 'libvpx']
      await runFfmpegSealedSeekable({
        bin: BIN,
        args: ['-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10', '-t', '1', ...video, '-pix_fmt', 'yuv420p'],
        dst,
        domain: randomBytes(16),
        key: (fileId) => fileKey(domainKey, fileId),
        chunkLog2: 12
      })
      assert.deepEqual(readdirSync(dir), [`out.${ext}`])
      const enc = readFileSync(dst)
      const plain = decryptChunked(domainKey, enc)
      const ebml = Buffer.from([0x1a, 0x45, 0xdf, 0xa3])
      assert.ok(ext === 'mp4' ? plain.includes(Buffer.from('ftyp')) : plain.subarray(0, 4).equals(ebml), 'container magic after decrypt')
      assert.ok(!enc.includes(Buffer.from('ftyp')) && !enc.includes(ebml), 'no plaintext marker in the sealed file')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

// Measured limit (SEC-scratch-intermediates-rest cp1): a sequential (live) WebM has no Duration or Cues, so alpha-motion
// previews (proxies.ts, VP9+alpha WebM) stay a documented exception on restricted staging. If a future FFmpeg writes a
// duration sequentially, this test fails on purpose: then switch proxies.ts to runFfmpegSealedSeekable.
test('sealed alpha webm is sealed and VP9 but has no duration (why alpha previews stay an exception)', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-alpha-'))
  try {
    const domainKey = randomBytes(32)
    const dst = path.join(dir, 'alpha.webm')
    await runFfmpegSealedSeekable({
      bin: BIN,
      args: ['-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10', '-t', '2', '-vf', 'format=yuva420p', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8', '-g', '12'],
      dst,
      domain: randomBytes(16),
      key: (fileId) => fileKey(domainKey, fileId),
      chunkLog2: 12
    })
    const enc = readFileSync(dst)
    assert.ok(!enc.includes(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])), 'no plaintext EBML marker in the sealed file')
    const plainPath = path.join(dir, 'plain.webm')
    writeFileSync(plainPath, decryptChunked(domainKey, enc))
    const probe = spawnSync(BIN!.replace(/ffmpeg\.exe$/, 'ffprobe.exe'), ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name', '-of', 'json', plainPath], { encoding: 'utf8' })
    console.log(probe.stdout.replace(/\s+/g, ' '))
    const j = JSON.parse(probe.stdout)
    assert.equal(j.streams[0].codec_name, 'vp9')
    assert.equal(j.format.duration, undefined, 'sequential WebM carries no duration')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
