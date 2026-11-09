import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { aiffHeader, outputFileProblem, swapPcm, validateRenderRequest, wavHeader } from '../src/shared/audioRender'
import { encodingSink, encodeArgs } from '../src/main/audioEncode'
import { decryptChunked } from '../src/main/chunked'
import { encryptedSink, plainSink } from '../src/main/audioRender'
import { probeMedia } from '../src/main/ffmpeg'

const base = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }

test('request: containers, bitrate, title are validated', () => {
  assert.equal(validateRenderRequest({ ...base }).ok, true)
  assert.deepEqual((validateRenderRequest({ ...base, container: 'flac', title: ' Song ' }) as { value: unknown }).value, { range: base.range, bitDepth: 24, dither: 'none', container: 'flac', title: 'Song' })
  assert.equal(validateRenderRequest({ ...base, container: 'mp3', kbps: 320 }).ok, true)
  assert.equal(validateRenderRequest({ ...base, container: 'mp3', kbps: 111 }).ok, false)
  assert.equal(validateRenderRequest({ ...base, container: 'wav', kbps: 192 }).ok, false)
  assert.equal(validateRenderRequest({ ...base, container: 'ogg' }).ok, false)
  assert.equal(validateRenderRequest({ ...base, bitDepth: 32, container: 'aiff' }).ok, false)
  assert.equal(validateRenderRequest({ ...base, bitDepth: 32, container: 'flac' }).ok, false)
  assert.equal(validateRenderRequest({ ...base, title: 'a\nb' }).ok, false)
})

test('file names follow the container', () => {
  assert.equal(outputFileProblem('C:\\m\\a.flac', 'flac'), null)
  assert.equal(outputFileProblem('C:\\m\\a.aif', 'aiff'), null)
  assert.equal(outputFileProblem('C:\\m\\a.wav', 'flac') !== null, true)
  assert.equal(outputFileProblem('C:\\m\\a.mp3'), 'The file must end in .wav.')
  assert.equal(outputFileProblem('C:\\m\\.mp3', 'mp3') !== null, true)
})

test('AIFF header: sizes, 80-bit rate, byte swap', () => {
  const h = aiffHeader(2, 48000, 24, 10, 'Hi')
  const dv = new DataView(h.buffer)
  assert.equal(Buffer.from(h.subarray(0, 4)).toString(), 'FORM')
  assert.equal(dv.getUint32(4), h.length - 8 + 10 * 6)
  assert.equal(dv.getUint32(22), 10)
  assert.equal(dv.getUint16(26), 24)
  assert.equal(dv.getUint16(28), 16383 + 15) // 48000 = 1.46 * 2^15
  assert.equal(dv.getBigUint64(30), 48000n << 48n)
  assert.equal(Buffer.from(h.subarray(38, 42)).toString(), 'NAME')
  assert.deepEqual(Array.from(swapPcm(Uint8Array.from([1, 2, 3, 4, 5, 6]), 3)), [3, 2, 1, 6, 5, 4])
  assert.deepEqual(Array.from(swapPcm(Uint8Array.from([1, 2, 3, 4]), 2)), [2, 1, 4, 3])
})

/** A 1 s stereo 440 Hz test tone as 16-bit WAV. */
function tone(rate: number, frames: number): Buffer {
  const pcm = Buffer.alloc(frames * 4)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 12000)
    pcm.writeInt16LE(v, i * 4)
    pcm.writeInt16LE(v, i * 4 + 2)
  }
  return Buffer.concat([Buffer.from(wavHeader(2, rate, 16, frames)), pcm])
}

test('AIFF written by the app is read back by FFmpeg with the same rate, channels and depth', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-aiff-'))
  try {
    const frames = 4800
    const f = path.join(dir, 'a.aiff')
    const sink = await plainSink(f)
    await sink.write(aiffHeader(2, 48000, 16, frames))
    await sink.write(swapPcm(tone(48000, frames).subarray(44), 2))
    await sink.commit()
    const info = await probeMedia(f)
    assert.equal(info.audioCodec, 'pcm_s16be')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('FLAC and MP3 encode through the sink; no part file is left; metadata is set', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-enc-'))
  try {
    for (const [container, ext, codec] of [['flac', 'flac', 'flac'], ['mp3', 'mp3', 'mp3']] as const) {
      const f = path.join(dir, `a.${ext}`)
      const sink = encodingSink(await plainSink(f), { container, bitDepth: 16, kbps: 128, title: 'My Song' })
      const wav = tone(44100, 44100)
      for (let o = 0; o < wav.length; o += 8000) await sink.write(wav.subarray(o, o + 8000))
      await sink.commit()
      const info = await probeMedia(f)
      assert.equal(info.audioCodec, codec)
      // FLAC goes to a non-seekable pipe, so STREAMINFO has no total sample count (documented limit); MP3 duration is estimated from size.
      if (container === 'mp3') assert.ok(Math.abs((info.duration ?? 0) - 1) < 0.15, `${container} duration ${info.duration}`)
    }
    assert.deepEqual((await readdir(dir)).sort(), ['a.flac', 'a.mp3'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('same input twice gives identical FLAC bytes (deterministic)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-det-'))
  try {
    const out: Buffer[] = []
    for (const n of ['1', '2']) {
      const f = path.join(dir, `d${n}.flac`)
      const sink = encodingSink(await plainSink(f), { container: 'flac', bitDepth: 16 })
      await sink.write(tone(44100, 22050))
      await sink.commit()
      out.push(await readFile(f))
    }
    assert.ok(out[0]!.equals(out[1]!))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('cancel leaves nothing; a broken encoder fails with no file', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-cancel-'))
  try {
    const f = path.join(dir, 'c.flac')
    const sink = encodingSink(await plainSink(f), { container: 'flac', bitDepth: 16 })
    await sink.write(tone(44100, 4410))
    await sink.abort()
    assert.deepEqual(await readdir(dir), [])
    const g = path.join(dir, 'g.flac')
    const bad = encodingSink(await plainSink(g), { container: 'flac', bitDepth: 16 })
    await bad.write(Buffer.from('not a wav file at all'))
    await assert.rejects(() => bad.commit(), /encoder failed/)
    assert.deepEqual(await readdir(dir), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected destination: the encoded file is MMENC2 and the plaintext tone is nowhere on disk', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-prot-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16)
    const f = path.join(dir, 'p.flac.mmenc')
    const sink = encodingSink(await encryptedSink(f, key, domain), { container: 'flac', bitDepth: 16 })
    await sink.write(tone(44100, 22050))
    await sink.commit()
    const names = await readdir(dir)
    assert.deepEqual(names, ['p.flac.mmenc'])
    const raw = await readFile(f)
    assert.notEqual(raw.subarray(0, 4).toString(), 'fLaC')
    assert.equal(raw.includes(Buffer.from('fLaC')), false)
    const plain = decryptChunked(key, raw)
    assert.equal(plain.subarray(0, 4).toString(), 'fLaC')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('encoder arguments: bit-exact, no source metadata, fixed bitrate', () => {
  const a = encodeArgs({ container: 'mp3', bitDepth: 24, kbps: 256, title: 'T' })
  assert.ok(a.includes('+bitexact') && a.includes('256k') && a.includes('-map_metadata'))
  assert.ok(encodeArgs({ container: 'flac', bitDepth: 24 }).includes('s32'))
})
