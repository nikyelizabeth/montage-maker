import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { PeakBuilder, decodePeaks, encodePeaks } from '../src/shared/audioPeaks'
import { decodeArgs, decodeToStereo } from '../src/main/audioDecode'
import { encryptedPeakStore, getPeaks, plainPeakStore } from '../src/main/audioPeaks'
import { readableFromEncrypted } from '../src/main/audioProtected'
import { EncryptedReader, encryptChunked } from '../src/main/chunked'
import { FFMPEG } from '../src/main/ffmpeg'

function wavBytes(rate: number, samples: Int16Array): Buffer {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

/** A distinctive, incompressible sample pattern so plaintext is recognisable in any file. */
function fixturePcm(frames: number): Int16Array {
  const pcm = new Int16Array(frames * 2)
  for (let i = 0; i < frames; i++) { pcm[i * 2] = ((i * 7919) % 50000) - 25000; pcm[i * 2 + 1] = 20000 - ((i * 104729) % 40000) }
  return pcm
}

function filesUnder(dir: string): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...filesUnder(p))
    else out.push(p)
  }
  return out
}

const peaksWorker = (): Worker => new Worker(new URL('../src/main/workers/peaks-worker.ts', import.meta.url))

test('discarding an unopened encrypted input closes and wipes its reader (peak-cache hit)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-protected-unused-'))
  try {
    const key = randomBytes(32)
    const file = path.join(dir, 'input.mmenc')
    writeFileSync(file, encryptChunked(key, randomBytes(16), Buffer.from('private audio')))
    const reader = await EncryptedReader.open(file, () => key)
    let closed = 0
    const close = reader.close.bind(reader)
    reader.close = async () => { closed++; await close() }
    const stream = readableFromEncrypted(reader)
    const done = new Promise<void>((resolve) => stream.once('close', resolve))
    stream.destroy()
    await done
    assert.equal(closed, 1)
    await assert.rejects(reader.read(0, 3))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('PeakBuilder + codec: min/max per block, partial last block, roundtrip, malformed rejected', () => {
  const b = new PeakBuilder(48000, 4)
  b.push(Float32Array.from([0.5, -0.5, -1, 1, 0.25, 0, 0, 0.75])) // 4 frames
  b.push(Float32Array.from([0.1, 0.1, -0.2, 0.2])) // 2 frames: partial block
  const p = b.finish()
  assert.equal(p.totalFrames, 6)
  assert.deepEqual([...p.data], [-32767, 16384, -16383, 32767, -6553, 3277, 3277, 6553])
  const round = decodePeaks(encodePeaks(p))
  assert.deepEqual(round && [...round.data], [...p.data])
  assert.equal(decodePeaks(Buffer.from('garbage')), null)
  const bad = encodePeaks(p)
  assert.equal(decodePeaks(bad.subarray(0, bad.length - 2)), null)
})

test('protected path: decrypt to memory only, bit-exact PCM, no plaintext file anywhere, no key in ffmpeg args', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-prot-'))
  const private_tmp = path.join(work, 'tmp')
  mkdirSync(private_tmp)
  const oldTemp = { TEMP: process.env['TEMP'], TMP: process.env['TMP'], TMPDIR: process.env['TMPDIR'] }
  process.env['TEMP'] = process.env['TMP'] = process.env['TMPDIR'] = private_tmp
  try {
    const frames = 40000
    const pcm = fixturePcm(frames)
    const key = randomBytes(32)
    const domain = randomBytes(16)
    const encFile = path.join(work, 'item.mmenc')
    writeFileSync(encFile, encryptChunked(key, domain, wavBytes(48000, pcm), 12))
    const reader = await EncryptedReader.open(encFile, () => Buffer.from(key))
    const input = { stream: readableFromEncrypted(reader) }

    const args = decodeArgs({ input, sampleRate: 48000, sourceChannels: 2 })
    const joined = args.join(' ')
    assert.ok(args.includes('pipe:0'))
    assert.ok(!joined.includes(key.toString('hex')) && !joined.includes(encFile) && !joined.includes(work))

    const got: number[] = []
    const gen = decodeToStereo({ bin: FFMPEG, input, sampleRate: 48000, sourceChannels: 2, chunkFrames: 8192 })
    for (;;) {
      const r = await gen.next()
      if (r.done) { assert.equal(r.value, frames); break }
      for (const s of r.value.samples) got.push(s)
      // while decoding, nothing plaintext may appear in the temp folder
      assert.deepEqual(filesUnder(private_tmp), [])
    }
    assert.equal(got.length, pcm.length)
    for (let i = 0; i < pcm.length; i++) assert.equal(got[i], pcm[i]! / 32768, `sample ${i}`)

    // Signature scan: a run of the plaintext PCM must not exist in any file we created (only the encrypted item).
    const sig = Buffer.from(pcm.buffer, pcm.byteOffset + 2000, 64)
    for (const f of filesUnder(work)) {
      assert.ok(!readFileSync(f).includes(sig), `plaintext signature found in ${f}`)
      assert.ok(!/\.(wav|pcm|raw|flac|mp3)(\.part)?$/i.test(f), `plaintext-looking file ${f}`)
    }
    assert.deepEqual(filesUnder(private_tmp), [])
  } finally {
    for (const [k, v] of Object.entries(oldTemp)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
    rmSync(work, { recursive: true, force: true })
  }
})

test('peaks: worker result matches the direct build, plain cache hit/invalidate, protected cache is encrypted only', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-peaks-'))
  try {
    const frames = 20000
    const pcm = fixturePcm(frames)
    const wavFile = path.join(work, 'a.wav')
    writeFileSync(wavFile, wavBytes(48000, pcm))
    const st = statSync(wavFile)
    const fp = { size: st.size, mtimeMs: st.mtimeMs }

    const direct = new PeakBuilder(48000, 256)
    direct.push(Float32Array.from(pcm, (v) => v / 32768))
    const want = direct.finish()

    // plain
    const plainDir = path.join(work, 'plain')
    const store = plainPeakStore(plainDir)
    const job = { bin: FFMPEG, input: { path: wavFile }, mediaId: 'm1', fingerprint: fp, sampleRate: 48000, sourceChannels: 2, store, createWorker: peaksWorker }
    const first = await getPeaks(job)
    assert.deepEqual([...first.data], [...want.data])
    assert.equal(first.totalFrames, frames)
    assert.equal(readdirSync(plainDir).length, 1)
    // cache hit: a broken ffmpeg path would fail if it decoded again
    const hit = await getPeaks({ ...job, bin: 'definitely-not-ffmpeg' })
    assert.deepEqual([...hit.data], [...want.data])
    // changed source -> new key, old entry removed
    const second = await getPeaks({ ...job, fingerprint: { size: fp.size + 1, mtimeMs: fp.mtimeMs } })
    assert.equal(second.totalFrames, frames)
    assert.equal(readdirSync(plainDir).length, 1)

    // protected: encrypted store only
    const key = randomBytes(32)
    const domainHex = randomBytes(16).toString('hex')
    const encDir = path.join(work, 'waves')
    const pstore = encryptedPeakStore(encDir, domainHex, () => key)
    const encFile = path.join(work, 'item.mmenc')
    writeFileSync(encFile, encryptChunked(key, Buffer.from(domainHex, 'hex'), wavBytes(48000, pcm), 12))
    const reader = await EncryptedReader.open(encFile, () => Buffer.from(key))
    const pj = { ...job, mediaId: 'p1', input: { stream: readableFromEncrypted(reader) }, store: pstore }
    const prot = await getPeaks(pj)
    assert.deepEqual([...prot.data], [...want.data])
    const files = filesUnder(encDir)
    assert.equal(files.length, 1)
    assert.ok(decodePeaks(readFileSync(files[0]!)) === null, 'stored protected peaks must not be readable plaintext')
    assert.ok(!readFileSync(files[0]!).includes(Buffer.from('MMPK1')))
    // locked area: no read, no write
    const locked = encryptedPeakStore(encDir, domainHex, () => null)
    assert.equal(await locked.get(path.basename(files[0]!, '.mmpk')), null)
    await assert.rejects(locked.put('peaks1-x-1-1-1-1', Buffer.from('x'), 'peaks1-x-'))
    // wrong key -> treated as a miss
    const wrong = encryptedPeakStore(encDir, domainHex, () => randomBytes(32))
    assert.equal(await wrong.get(path.basename(files[0]!, '.mmpk')), null)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})
