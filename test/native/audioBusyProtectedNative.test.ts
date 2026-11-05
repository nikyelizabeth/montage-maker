// REAL native service (DAW-B7d4), headless: (1) the service keeps playing while this process (the stand-in for a blocked
// renderer/main thread) is busy; (2) protected media through the pump and the real service: bit-exact output, no plaintext
// audio file in the temp folder, no key or protected path in anything sent to or received from the service.
// Real-device playback is NOT covered here (headless runs use the null device); see the report. Skipped without the binary.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioEngineSession } from '../../src/main/audioEngine'
import { readableFromEncrypted } from '../../src/main/audioProtected'
import { ClipPump, PlaybackSession } from '../../src/main/audioPump'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { EncryptedReader, encryptChunked } from '../../src/main/chunked'
import { FFMPEG } from '../../src/main/ffmpeg'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../../src/shared/music/model'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
const sleep =(ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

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
function pattern(frames: number): Int16Array {
  const pcm = new Int16Array(frames * 2)
  for (let i = 0; i < frames; i++) { pcm[i * 2] = ((i * 7919) % 50000) - 25000; pcm[i * 2 + 1] = 20000 - ((i * 104729) % 40000) }
  return pcm
}
function checksum(out: Float32Array): string {
  const bits = new Uint32Array(out.buffer, out.byteOffset, out.length)
  const mask = (1n << 64n) - 1n
  let h = 1469598103934665603n
  for (let i = 0; i < bits.length; i++) h = ((h ^ BigInt(bits[i]!)) * 1099511628211n) & mask
  return h.toString(16).replace(/^0+/, '')
}
const norm = (hex: unknown): string => String(hex).replace(/^0+/, '')
function filesUnder(dir: string): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...filesUnder(p))
    else out.push(p)
  }
  return out
}
function section(start: number, length: number): MusicSection {
  let s = emptyMusicSection(48000)
  for (const c of [{ op: 'addTrack', id: 't1', name: 't1', type: 'audio' }, { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'm1' }, start, length } }] as const) {
    const r = applyMusicCommand(s, c)
    assert.ok(r.ok)
    if (r.ok) s = r.section
  }
  return s
}

test('renderer busy: the service keeps its own clock while this process is blocked for 3 s (paced null device)', { skip, timeout: 60000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-busy-'))
  const svc = make()
  try {
    const frames = 48000 * 8
    const pcm = pattern(frames)
    const file = path.join(dir, 'a.wav')
    writeFileSync(file, wavBytes(48000, pcm))
    assert.equal(await svc.ensureStarted(), true)
    const engine = new AudioEngineSession(svc)
    const s = new PlaybackSession(svc, engine, new ClipPump(svc, { bin: FFMPEG }), async () => ({ ok: true, input: async () => ({ path: file }), sourceChannels: 2, frames }))
    const nd = await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 512 })
    assert.ok(nd.ok, nd.ok ? '' : nd.error)
    assert.equal((await s.sync(section(0, frames), { 'library:m1': 'x' })).ok, true)
    assert.equal((await engine.transport({ action: 'play' })).ok, true)
    await sleep(300)
    const before = await svc.request({ type: 'getEngineState' })
    assert.ok(before.ok)
    // Block this thread (no timers, no IO callbacks served) for 3 s.
    const t0 = Date.now()
    while (Date.now() - t0 < 3000) { /* busy */ }
    const after = await svc.request({ type: 'getEngineState' })
    assert.ok(after.ok && before.ok)
    if (!after.ok || !before.ok) return
    const advanced = (after.result['position'] as number) - (before.result['position'] as number)
    // 3 s of audio at 48 kHz, minus nothing: the clock ran on in the service. Allow for scheduling slack.
    assert.ok(advanced >= 48000 * 2.8, `position advanced only ${advanced} frames while blocked`)
    assert.equal(after.result['playing'], true)
    assert.equal(after.result['callbackOverruns'], 0, 'audio callback overruns')
    assert.equal(after.result['lateCommands'], 0)
    assert.equal(after.result['missingFrames'] ?? 0, 0)
    assert.equal((await engine.transport({ action: 'stop' })).ok, true)
  } finally {
    await svc.stop()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('protected media through the pump and the real service: bit-exact, no plaintext on disk, no key or path to the service', { skip, timeout: 60000 }, async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-protn-'))
  const privateTmp = path.join(work, 'tmp')
  mkdirSync(privateTmp)
  const oldTemp = { TEMP: process.env['TEMP'], TMP: process.env['TMP'], TMPDIR: process.env['TMPDIR'] }
  process.env['TEMP'] = process.env['TMP'] = process.env['TMPDIR'] = privateTmp
  const svc = make()
  const seen: string[] = []
  try {
    const frames = 60_000
    const pcm = pattern(frames)
    const key = randomBytes(32)
    const domain = randomBytes(16)
    const encFile = path.join(work, 'secret-item.mmenc')
    writeFileSync(encFile, encryptChunked(key, domain, wavBytes(48000, pcm), 12))

    assert.equal(await svc.ensureStarted(), true)
    // Record everything crossing the control channel in both directions.
    const orig = svc.request.bind(svc)
    ;(svc as unknown as { request: unknown }).request = async (...a: Parameters<typeof orig>) => {
      seen.push(JSON.stringify(a))
      const r = await orig(...a)
      seen.push(JSON.stringify(r))
      return r
    }
    svc.addEventListener((e) => { seen.push(JSON.stringify(e)) })

    const engine = new AudioEngineSession(svc)
    const resolve = async () => ({
      ok: true as const,
      input: async () => ({ stream: readableFromEncrypted(await EncryptedReader.open(encFile, () => Buffer.from(key))) }),
      sourceChannels: 2,
      frames,
    })
    const s = new PlaybackSession(svc, engine, new ClipPump(svc, { bin: FFMPEG }), resolve)
    const r = await s.sync(section(1000, frames), { 'library:m1': 'x' })
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.deepEqual(filesUnder(privateTmp), [], 'temp folder must stay empty while streaming')
    assert.equal((await engine.transport({ action: 'play' })).ok, true)
    const out = await svc.request({ type: 'renderBlocks', sampleRate: 48000, frames: frames + 1000, blockSize: 512 })
    assert.ok(out.ok, out.ok ? '' : out.error)
    if (!out.ok) return
    const want = new Float32Array((frames + 1000) * 2)
    pcm.forEach((v, i) => { want[2000 + i] = v / 32768 })
    assert.equal(norm(out.result['checksum']), checksum(want))
    assert.equal(out.result['missingFrames'], 0)

    // No plaintext audio anywhere we created, and the temp folder is still empty.
    const sig = Buffer.from(pcm.buffer, pcm.byteOffset + 2000, 64)
    for (const f of filesUnder(work)) {
      assert.ok(!readFileSync(f).includes(sig), `plaintext signature found in ${f}`)
      assert.ok(!/\.(wav|pcm|raw|flac|mp3)(\.part)?$/i.test(f), `plaintext-looking file ${f}`)
    }
    assert.deepEqual(filesUnder(privateTmp), [])

    // Nothing sensitive was sent to or came back from the service, nor is in its arguments/environment.
    const everything = [...seen, JSON.stringify(opts!.args ?? []), JSON.stringify(opts!.envExtra ?? {})].join('\n')
    for (const needle of [key.toString('hex'), key.toString('base64'), domain.toString('hex'), encFile, 'secret-item', work]) {
      assert.ok(!everything.includes(needle), `service traffic contains ${needle.slice(0, 12)}...`)
    }
  } finally {
    await svc.stop()
    for (const [k, v] of Object.entries(oldTemp)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
    rmSync(work, { recursive: true, force: true })
  }
})
