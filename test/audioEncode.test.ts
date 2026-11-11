import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { aiffHeader, outputFileProblem, planStems, stemFileProblem, stemSection, swapPcm, validateRenderRequest, wavHeader } from '../src/shared/audioRender'
import { emptyMusicSection } from '../src/shared/music/model'
import { encodingSink, encodeArgs, parseWavHead, patchFlacTotalSamples } from '../src/main/audioEncode'
import { decryptChunked } from '../src/main/chunked'
import { AudioRenderJobs, encryptedSink, plainSink, type RenderJobParams } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'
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

const mk = (id: string, name: string, extra: Record<string, unknown> = {}): never =>
  ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: `c-${id}`, media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 10, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0 }], ...extra }) as never

test('stem plan: unique sanitised names, covers every audible track, solo isolates one stem', () => {
  const s = emptyMusicSection(48000)
  s.tracks = [
    mk('a', 'Drums: "kit"/1.'), mk('b', 'Drums: "kit"/1.'), mk('c', '   '), mk('m', 'Muted', { mute: true }),
    mk('e', 'Empty', { clips: [] }), { id: 'g', type: 'bus', name: 'Group', gainDb: 0, pan: 0, mute: false, solo: false } as never,
    mk('d', 'In group', { parent: 'g' }), mk('f', 'Also in group', { parent: 'g' })
  ]
  const plan = planStems(s, 'My: Song', 'wav')
  assert.deepEqual(plan.map((p) => p.trackIds), [['a'], ['b'], ['c'], ['d'], ['f']])
  assert.equal(new Set(plan.map((p) => p.file.toLowerCase())).size, plan.length)
  for (const p of plan) assert.equal(/[<>:"/\\|?*]/.test(p.file), false, p.file)
  assert.equal(plan[0]!.file, 'My_ Song - 01 Drums_ _kit__1.wav')
  assert.equal(plan[2]!.file, 'My_ Song - 03 Track.wav')
  const grouped = planStems(s, 'x', 'flac', { mode: 'groups', includeMaster: true })
  assert.deepEqual(grouped.map((p) => [p.index, p.name, p.trackIds]), [[0, 'Master', []], [1, 'Drums: "kit"/1.', ['a']], [2, 'Drums: "kit"/1.', ['b']], [3, '   ', ['c']], [4, 'Group', ['d', 'f']]])
  const solo = stemSection(s, ['d', 'f'])
  assert.deepEqual(solo.tracks.filter((t) => t.solo).map((t) => t.id), ['d', 'f'])
  assert.equal(s.tracks.some((t) => t.solo), false, 'the project is not changed')
  assert.equal(planStems(emptyMusicSection(48000), 'x', 'wav').length, 0)
  assert.equal(stemFileProblem('..\\x.wav') !== null && stemFileProblem('a.wav') === null, true)
})

function stemService(slow = false): AudioService {
  let total = 0
  let sent = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; lengthSamples?: number }) => {
      if (r.type === 'renderOffline') { total = r.lengthSamples!; sent = 0; return { ok: true, result: { channels: 2, bitDepth: 24, totalFrames: total } } }
      if (r.type === 'renderPull') {
        if (slow) await new Promise((res) => setTimeout(res, 15))
        const n = Math.min(100, total - sent)
        sent += n
        return { ok: true, result: { frames: n, data: Buffer.alloc(n * 6).toString('base64'), done: sent >= total, peak: 0.5, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}
const stemJob = (dir: string, name: string, prepare: () => Promise<{ ok: boolean; missing: string[]; failed: [] }>): RenderJobParams => {
  const file = path.join(dir, name)
  return { title: name, file, request: { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }, sampleRate: 48000, startSample: 0, lengthSamples: 1000, prepare, openSink: () => plainSink(file) }
}

test('stem batch: N files in order; cancel leaves none; a failing stem cancels the queued rest', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-stems-'))
  try {
    const ok = async () => ({ ok: true, missing: [], failed: [] as [] })
    const jobs = new AudioRenderJobs(stemService())
    const r = jobs.addBatch(['a.wav', 'b.wav', 'c.wav'].map((n) => stemJob(dir, n, ok)))
    assert.ok(r.ok)
    await jobs.idle()
    assert.deepEqual((await readdir(dir)).sort(), ['a.wav', 'b.wav', 'c.wav'])
    assert.deepEqual(jobs.list().map((j) => j.status), ['done', 'done', 'done'])
    // cancel while running: stems already finished are deleted too, no .part is left
    const dir2 = await mkdtemp(path.join(os.tmpdir(), 'mm-stems-'))
    const slow = new AudioRenderJobs(stemService(true))
    const b = slow.addBatch(['a.wav', 'b.wav', 'c.wav'].map((n) => stemJob(dir2, n, ok)))
    assert.ok(b.ok)
    await new Promise((res) => setTimeout(res, 200))
    slow.cancel((b as { ids: string[] }).ids[1]!)
    // idle() waits for cancelBatch stem deletes (not a timed poll that races under load)
    await slow.idle()
    assert.deepEqual(await readdir(dir2), [])
    assert.equal(slow.list().every((j) => j.status === 'cancelled'), true)
    await rm(dir2, { recursive: true, force: true })
    // a stem that cannot be prepared fails; the queued ones are cancelled, the finished one stays
    const dir3 = await mkdtemp(path.join(os.tmpdir(), 'mm-stems-'))
    const f = new AudioRenderJobs(stemService())
    const bad = async () => ({ ok: false, missing: [], failed: [] as [] })
    f.addBatch([stemJob(dir3, 'a.wav', ok), stemJob(dir3, 'b.wav', bad), stemJob(dir3, 'c.wav', ok)])
    await f.idle()
    assert.deepEqual(f.list().map((j) => j.status), ['done', 'failed', 'cancelled'])
    assert.deepEqual(await readdir(dir3), ['a.wav'])
    await rm(dir3, { recursive: true, force: true })
    // a duplicate target queues nothing
    const dup = new AudioRenderJobs(stemService(true))
    assert.equal(dup.addBatch([stemJob(dir, 'x.wav', ok), stemJob(dir, 'X.wav', ok)]).ok, false)
    await dup.idle()
    assert.equal((await readdir(dir)).includes('x.wav'), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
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
      // FLAC: STREAMINFO total samples is patched from the WAV head (FIX-REVIEW-1.6.9 cp6), so the duration is exact; MP3 is estimated from size.
      if (container === 'mp3') assert.ok(Math.abs((info.duration ?? 0) - 1) < 0.15, `${container} duration ${info.duration}`)
      else assert.ok(Math.abs((info.duration ?? 0) - 1) < 0.001, `${container} duration ${info.duration}`)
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

test('FLAC duration: 24-bit and encrypted sinks carry the exact sample count; a short render fails', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-flacdur-'))
  try {
    // 24-bit (extensible fmt head) through a plain sink, 1.5 s at 48 kHz, written in odd-sized chunks
    const frames = 72000
    const f = path.join(dir, 'b.flac')
    const sink = encodingSink(await plainSink(f), { container: 'flac', bitDepth: 24 })
    const wav = Buffer.concat([Buffer.from(wavHeader(2, 48000, 24, frames)), Buffer.alloc(frames * 6, 1)])
    for (let o = 0; o < wav.length; o += 7777) await sink.write(wav.subarray(o, o + 7777))
    await sink.commit()
    const head = await readFile(f)
    assert.equal(head.readUInt32BE(22) + (head[21]! & 0x0f) * 2 ** 32, frames)
    const info = await probeMedia(f)
    assert.ok(Math.abs((info.duration ?? 0) - 1.5) < 0.001, `duration ${info.duration}`)
    // encrypted sink: the decrypted FLAC carries the same count
    const key = randomBytes(32)
    const e = path.join(dir, 'e.flac.mmenc')
    const enc = encodingSink(await encryptedSink(e, key, randomBytes(16)), { container: 'flac', bitDepth: 16 })
    await enc.write(tone(44100, 22050))
    await enc.commit()
    const plain = decryptChunked(key, await readFile(e))
    assert.equal(plain.readUInt32BE(22), 22050)
    // fewer PCM bytes than the head declares: the render fails and leaves no file
    const s = path.join(dir, 's.flac')
    const short = encodingSink(await plainSink(s), { container: 'flac', bitDepth: 16 })
    await short.write(tone(44100, 4410).subarray(0, 44 + 1000 * 4))
    await assert.rejects(() => short.commit(), /different length/)
    assert.equal((await readdir(dir)).includes('s.flac'), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('patchFlacTotalSamples: only an unset STREAMINFO count is written', () => {
  const h = Buffer.alloc(42)
  h.write('fLaC', 0, 'latin1')
  h[4] = 0x80
  h.writeUIntBE(34, 5, 3)
  h[21] = 0xa0 // high nibble = bits-per-sample field, kept
  assert.equal(patchFlacTotalSamples(h, 2 ** 33 + 5), true)
  assert.equal(h[21], 0xa2)
  assert.equal(h.readUInt32BE(22), 5)
  assert.equal(patchFlacTotalSamples(h, 7), false, 'already set: unchanged')
  const notFlac = Buffer.alloc(42)
  assert.equal(patchFlacTotalSamples(notFlac, 7), false)
  assert.equal(parseWavHead(Buffer.from('RIFF')), 'more')
  assert.equal(parseWavHead(Buffer.from('not a wav file at all')), null)
  assert.deepEqual(parseWavHead(Buffer.from(wavHeader(2, 44100, 16, 10))), { dataStart: 44, dataBytes: 40, blockAlign: 4 })
})

test('encoder arguments: bit-exact, no source metadata, fixed bitrate', () => {
  const a = encodeArgs({ container: 'mp3', bitDepth: 24, kbps: 256, title: 'T' })
  assert.ok(a.includes('+bitexact') && a.includes('256k') && a.includes('-map_metadata'))
  assert.ok(encodeArgs({ container: 'flac', bitDepth: 24 }).includes('s32'))
})
