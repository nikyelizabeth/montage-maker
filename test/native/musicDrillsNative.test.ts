// DAW-B10c failure drills against the REAL native service (headless, null device): the service is killed during playback, and
// the profile lock (what index.ts does on lock: drop the playback session, stop the service, keys go) arrives during playback,
// during clip streaming and during a render to a protected destination. Skipped without the binary (npm run build:native).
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
import { AudioRenderJobs, encryptedSink } from '../../src/main/audioRender'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { EncryptedReader, encryptChunked } from '../../src/main/chunked'
import { FFMPEG } from '../../src/main/ffmpeg'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../../src/shared/music/model'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const SR = 48000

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
  let s = emptyMusicSection(SR)
  for (const c of [{ op: 'addTrack', id: 't1', name: 't1', type: 'audio' }, { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'm1' }, start, length } }] as const) {
    const r = applyMusicCommand(s, c)
    assert.ok(r.ok)
    if (r.ok) s = r.section
  }
  return s
}
const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true } catch { return false } }
async function waitFor(fn: () => boolean | Promise<boolean>, ms = 15000): Promise<boolean> {
  for (let t = 0; t < ms; t += 25) { if (await fn()) return true; await sleep(25) }
  return false
}
async function mixOf(svc: AudioService, engine: AudioEngineSession, frames: number): Promise<{ checksum: string; missing: number; raw: string }> {
  assert.equal((await engine.transport({ action: 'locate', position: 0 })).ok, true)
  assert.equal((await engine.transport({ action: 'play' })).ok, true)
  const out = await svc.request({ type: 'renderBlocks', sampleRate: SR, frames, blockSize: 512 })
  assert.ok(out.ok, out.ok ? '' : out.error)
  const r = out.ok ? out.result : {}
  assert.equal((await engine.transport({ action: 'stop' })).ok, true)
  return { checksum: String(r['checksum']), missing: Number(r['missingFrames'] ?? 0), raw: JSON.stringify(r) }
}

test('service killed during playback: it restarts, the graph and clips come back, nothing is lost, audio does not start by itself', { skip, timeout: 90000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-drill-kill-'))
  const svc = make()
  try {
    const frames = SR * 4
    const file = path.join(dir, 'a.wav')
    writeFileSync(file, wavBytes(SR, pattern(frames)))
    assert.equal(await svc.ensureStarted(), true)
    const engine = new AudioEngineSession(svc)
    const s = new PlaybackSession(svc, engine, new ClipPump(svc, { bin: FFMPEG }), async () => ({ ok: true, input: async () => ({ path: file }), sourceChannels: 2, frames }))
    const sec = section(0, frames)
    const secBefore = JSON.stringify(sec)
    const projectFile = path.join(dir, 'song.montage')
    writeFileSync(projectFile, secBefore)
    assert.equal((await s.sync(sec, { 'library:m1': 'x' })).ok, true)
    const reference = await mixOf(svc, engine, SR * 2)
    assert.equal(reference.missing, 0)
    const second = await mixOf(svc, engine, SR * 2)

    // Playing, then the process is killed.
    assert.equal((await engine.transport({ action: 'locate', position: SR })).ok, true)
    assert.equal((await engine.transport({ action: 'play' })).ok, true)
    await sleep(300)
    const pid = svc.pid!
    process.kill(pid)
    assert.ok(await waitFor(() => svc.status !== 'ready'), 'the supervisor noticed')
    assert.ok(await waitFor(() => svc.status === 'ready' && engine.state.rebuilds >= 1), 'the supervisor restarted the service and the graph was rebuilt')
    assert.notEqual(svc.pid, pid)
    assert.equal(alive(pid), false, 'the old process is gone')

    // Rebuilt but not playing: audio never restarts by itself after a crash. The position is kept (at or after the locate).
    const st = await svc.request({ type: 'getEngineState' })
    assert.ok(st.ok)
    assert.equal(st.ok && st.result['playing'], false)
    assert.ok(engine.state.position >= SR, `position kept (${engine.state.position})`)
    assert.equal(engine.state.graph?.tracks.length, 1)

    // The pump streams the clip again; once it is back the mix is bit-identical to before the crash.
    await sleep(3000) // the re-stream of a 4 s clip is far shorter than this; mixing while it streams is not what is under test
    // The live engine's mix depends on how many passes it has already made (the first pass of a fresh state differs from the
    // second, before and after the crash alike), so the comparison is pass for pass: first after the restart against the first
    // before the crash, second against second.
    const afterFirst = await mixOf(svc, engine, SR * 2)
    const afterSecond = await mixOf(svc, engine, SR * 2)
    assert.equal(engine.state.lastRebuildError, null)
    assert.equal(afterFirst.checksum, reference.checksum, 'the restored clip plays exactly what it played before the crash')
    assert.equal(afterSecond.checksum, second.checksum)
    assert.notEqual(afterFirst.checksum, 'undefined')

    // The project was never touched by the crash.
    assert.equal(JSON.stringify(sec), secBefore)
    assert.equal(readFileSync(projectFile, 'utf8'), secBefore)
  } finally {
    await svc.stop()
    rmSync(dir, { recursive: true, force: true })
  }
})

interface Locked { work: string; privateTmp: string; svc: AudioService; key: Buffer; domain: Buffer; encFile: string; pcm: Int16Array; restore: () => void }
async function withProtected(frames: number, fn: (l: Locked) => Promise<void>): Promise<void> {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-drill-lock-'))
  const privateTmp = path.join(work, 'tmp')
  mkdirSync(privateTmp)
  const old = { TEMP: process.env['TEMP'], TMP: process.env['TMP'], TMPDIR: process.env['TMPDIR'] }
  process.env['TEMP'] = process.env['TMP'] = process.env['TMPDIR'] = privateTmp
  const restore = (): void => { for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } }
  const svc = make()
  try {
    const pcm = pattern(frames)
    const key = randomBytes(32)
    const domain = randomBytes(16)
    const encFile = path.join(work, 'secret-item.mmenc')
    writeFileSync(encFile, encryptChunked(key, domain, wavBytes(SR, pcm), 12))
    assert.equal(await svc.ensureStarted(), true)
    await fn({ work, privateTmp, svc, key, domain, encFile, pcm, restore })
  } finally {
    await svc.stop()
    restore()
    rmSync(work, { recursive: true, force: true })
  }
}
/** No plaintext audio anywhere under the work folder and nothing in the private temp folder. */
function assertNoPlaintext(l: Locked, from = 2000): void {
  const sig = Buffer.from(l.pcm.buffer, l.pcm.byteOffset + from, 64)
  for (const f of filesUnder(l.work)) {
    if (f === l.encFile) continue
    assert.ok(!readFileSync(f).includes(sig), `plaintext signature found in ${f}`)
    assert.ok(!/\.(wav|pcm|raw|flac|mp3|part)$/i.test(f), `plaintext-looking file ${f}`)
  }
  assert.deepEqual(filesUnder(l.privateTmp), [], 'temp folder is empty')
}

test('profile lock during playback: playback stops cleanly, the service is gone, the key is dropped, no plaintext anywhere', { skip, timeout: 60000 }, async () => {
  const frames = SR * 6
  await withProtected(frames, async (l) => {
    const engine = new AudioEngineSession(l.svc)
    const pump = new ClipPump(l.svc, { bin: FFMPEG })
    const keyHolder = Buffer.from(l.key)
    const resolve = async () => ({ ok: true as const, input: async () => ({ stream: readableFromEncrypted(await EncryptedReader.open(l.encFile, () => keyHolder)) }), sourceChannels: 2, frames })
    const s = new PlaybackSession(l.svc, engine, pump, resolve)
    assert.equal((await l.svc.request({ type: 'openNullDevice', sampleRate: SR, bufferFrames: 512 })).ok, true)
    assert.equal((await s.sync(section(1000, frames), { 'library:m1': 'x' })).ok, true)
    assert.equal((await engine.transport({ action: 'play' })).ok, true)
    await sleep(300)
    const pid = l.svc.pid!

    // ---- the lock (index.ts lock hooks): drop the playback session, stop the service, zero the key.
    pump.dispose()
    await l.svc.stop()
    keyHolder.fill(0)

    assert.equal(l.svc.status, 'stopped')
    assert.ok(await waitFor(() => !alive(pid), 5000), 'the service process has exited')
    assert.equal((await engine.transport({ action: 'play' })).ok, false, 'no transport after the lock')
    assert.equal(await l.svc.ensureStarted(), false, 'a stopped service does not restart by itself (the next unlock makes a new one)')
    assertNoPlaintext(l)
  })
})

test('profile lock while clips are still streaming from protected media: the load ends, nothing hangs, nothing plaintext is left', { skip, timeout: 60000 }, async () => {
  const frames = SR * 40 // long enough that the lock arrives mid-stream
  await withProtected(frames, async (l) => {
    const engine = new AudioEngineSession(l.svc)
    const pump = new ClipPump(l.svc, { bin: FFMPEG, chunkFrames: 4096 })
    const keyHolder = Buffer.from(l.key)
    const resolve = async () => ({ ok: true as const, input: async () => ({ stream: readableFromEncrypted(await EncryptedReader.open(l.encFile, () => keyHolder)) }), sourceChannels: 2, frames })
    const s = new PlaybackSession(l.svc, engine, pump, resolve)
    const syncing = s.sync(section(0, frames), { 'library:m1': 'x' })
    await sleep(150)
    pump.dispose()
    await l.svc.stop()
    keyHolder.fill(0)
    const done = await Promise.race([syncing.then((r) => r), sleep(20000).then(() => 'hung' as const)])
    assert.notEqual(done, 'hung', 'sync did not hang after the lock')
    if (done !== 'hung') assert.ok(!done.ok || done.failed.length > 0 || done.loaded.length === 0, 'the clip is not reported as playable')
    assertNoPlaintext(l, 0)
  })
})

test('profile lock during a render to a protected destination: the job fails cleanly, no .part, no final file, no plaintext; a new service renders again', { skip, timeout: 90000 }, async () => {
  await withProtected(SR, async (l) => {
    const jobs = new AudioRenderJobs(l.svc)
    const long = SR * 3600
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: long, source: { kind: 'dc', amp: 0.1 } }] }] }
    const target = path.join(l.work, 'mix.wav')
    const r = jobs.add({
      title: 'Mix', file: target,
      request: { range: { kind: 'selection', start: 0, end: long }, bitDepth: 24, dither: 'none' },
      sampleRate: SR, startSample: 0, lengthSamples: long,
      prepare: async () => { const a = await l.svc.request({ type: 'setGraph', graph: g }); return { ok: a.ok, error: a.ok ? undefined : a.error, missing: [], failed: [] } },
      openSink: () => encryptedSink(target, l.key, l.domain)
    })
    assert.ok(r.ok, r.ok ? '' : r.error)
    const id = (r as { id: string }).id
    assert.ok(await waitFor(() => !!jobs.list().find((j) => j.id === id)?.running && readdirSync(l.work).some((n) => n.startsWith('mix.wav'))), 'the render is writing')

    // ---- the lock arrives: the service stops (the sink's key is still the job's own copy until the job ends).
    await l.svc.stop()
    await jobs.idle()
    const s = jobs.list().find((j) => j.id === id)!
    assert.equal(s.status, 'failed')
    assert.match(String(s.error), /audio engine|not available|stopped/i)
    assert.deepEqual(readdirSync(l.work).filter((n) => n.startsWith('mix.wav')), [], 'no partial and no final file')
    assertNoPlaintext(l)

    // ---- after the next unlock a fresh service renders the same job (retry) to a complete encrypted file.
    const fresh = make()
    try {
      assert.equal(await fresh.ensureStarted(), true)
      const small = new AudioRenderJobs(fresh)
      const t2 = path.join(l.work, 'again.wav')
      const gShort: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: 4800, source: { kind: 'dc', amp: 0.1 } }] }] }
      const r2 = small.add({
        title: 'Mix', file: t2,
        request: { range: { kind: 'selection', start: 0, end: 4800 }, bitDepth: 24, dither: 'none' },
        sampleRate: SR, startSample: 0, lengthSamples: 4800,
        prepare: async () => { const a = await fresh.request({ type: 'setGraph', graph: gShort }); return { ok: a.ok, missing: [], failed: [] } },
        openSink: () => encryptedSink(t2, l.key, l.domain)
      })
      assert.ok(r2.ok, r2.ok ? '' : r2.error)
      await small.idle()
      assert.equal(small.list().find((j) => j.id === (r2 as { id: string }).id)!.status, 'done')
      const enc = readFileSync(t2)
      assert.equal(enc.toString('latin1', 0, 6), 'MMENC2')
      assert.equal(enc.includes(Buffer.from('RIFF')), false)
    } finally {
      await fresh.stop()
    }
    assert.deepEqual(filesUnder(l.privateTmp), [])
  })
})
