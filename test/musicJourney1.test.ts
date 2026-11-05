// DAW-B10a: journey 1 as far as 1.6.5 builds it, headless against the REAL native service (null device, no sound card):
// create a music project -> add audio -> arrange (add / move / trim, snapped) -> play -> fader and pan -> render WAV twice
// (byte-identical) -> save -> reopen -> identical state and identical render. Skipped when the binary is missing
// (`npm run build:native`). Audio decoding is not part of this test: the PCM is streamed to the service like the decoder would.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { AudioRenderJobs, plainSink, type RenderJobParams } from '../src/main/audioRender'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'
import { serializeGraph, type GraphDescription } from '../src/shared/audioGraph'
import { mediaKey, sectionRefs, sectionToGraph } from '../src/shared/audioPlayback'
import { renderSpan } from '../src/shared/audioRender'
import { encodeClipChunk } from '../src/shared/audioStream'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection, type MusicSource } from '../src/shared/music/model'
import { snapSample } from '../src/shared/music/snap'
import { starterMusicSection } from '../src/shared/music/starter'
import { TempoMap } from '../src/shared/music/timebase'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const SR = 48000
const f = Math.fround
const sha = (b: Buffer | Uint8Array): string => createHash('sha256').update(b).digest('hex')

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]): Promise<Record<string, unknown>> {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? (reply.result as Record<string, unknown>) : {}
}

async function stream(svc: AudioService, handle: number, pcm: Float32Array): Promise<void> {
  const frames = pcm.length / 2
  await req(svc, { type: 'loadClip', handle, sampleRate: SR, frames })
  for (let off = 0; off < frames; off += 4096) {
    const n = Math.min(4096, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

function fixture(n: number, phase = 0): Float32Array {
  const a = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    a[2 * i] = f(Math.sin((i + 1 + phase) * 0.01) * 0.8 + 0.001)
    a[2 * i + 1] = f(Math.cos((i + 1 + phase) * 0.013) * 0.6 + 0.001)
  }
  return a
}

const mk = (id: string, seconds: number): MusicSource => ({ id, ref: `C:\\music\\${id}.wav`, name: `${id}.wav`, duration: seconds, channels: 2, sampleRate: SR })

function apply(raw: unknown, ...cmds: MusicCommand[]): MusicSection {
  let cur = raw
  for (const c of cmds) {
    const r = applyMusicCommand(cur, c)
    assert.ok(r.ok, r.ok ? '' : `${c.op}: ${r.reason}`)
    cur = r.section
  }
  return cur as MusicSection
}

const HANDLES: Record<string, number> = { 'music:s1': 1, 'music:s2': 2 }
const graphOf = (s: MusicSection): GraphDescription => {
  const g = sectionToGraph(s, (key) => HANDLES[key])
  assert.ok(g.ok, g.ok ? '' : g.error)
  return g.value
}

test('journey 1 (1.6.5 slice): create, add audio, arrange, play, fader/pan, render twice, save, reopen', { skip, timeout: 120000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-journey1-'))
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    // ---- create: a new music project (starter section, as File > New Music Project makes it)
    const created = starterMusicSection({ bpm: 120, num: 4, den: 4, sampleRate: SR })
    assert.equal(readMusic(created).status, 'ok')
    assert.ok(created.tracks.length >= 2, 'the starter has at least two audio tracks')
    const [t1, t2] = [created.tracks[0]!.id, created.tracks[1]!.id]
    const map = new TempoMap({ tempo: created.tempoMap, sig: created.timeSigMap }, SR)
    const beat = SR / 2
    assert.equal(snapSample(30000, 'beat', map), beat)
    assert.equal(snapSample(100000, 'bar', map), 4 * beat)

    // ---- add audio: two imported sources placed as clips (the source is stored in the section with the first clip)
    const s1 = mk('s1', 2), s2 = mk('s2', 1.5)
    let section = apply(created,
      { op: 'addClip', trackId: t1, source: s1, clip: { id: 'c1', media: { kind: 'music', id: 's1' }, start: 0, length: 2 * SR } },
      { op: 'addClip', trackId: t2, source: s2, clip: { id: 'c2', media: { kind: 'music', id: 's2' }, start: snapSample(30000, 'beat', map), length: 72000 } })
    assert.equal(section.tracks[1]!.clips![0]!.start, beat)

    // ---- arrange: move onto the next bar (snapped), trim the head of c2 and the tail of c1
    section = apply(section,
      { op: 'moveClip', id: 'c2', start: snapSample(100000, 'bar', map) },
      { op: 'trimClip', id: 'c2', sourceStart: 12000, length: 60000, start: 4 * beat + 12000 },
      { op: 'trimClip', id: 'c1', sourceStart: 0, length: 90000, start: 0 })
    const c1 = section.tracks[0]!.clips![0]!, c2 = section.tracks[1]!.clips![0]!
    assert.deepEqual([c1.start, c1.length, c2.start, c2.sourceStart, c2.length], [0, 90000, 4 * beat + 12000, 12000, 60000])

    // ---- fader / pan / master
    section = apply(section,
      { op: 'setTrack', id: t1, gainDb: -6, pan: 0.3 },
      { op: 'setTrack', id: t2, pan: -0.4 },
      { op: 'setMaster', gainDb: -1 })

    // ---- the engine loads the sources by handle; the graph is built from the section
    assert.deepEqual(sectionRefs(section), { 'music:s1': s1.ref, 'music:s2': s2.ref })
    assert.equal(mediaKey(c1.media), 'music:s1')
    assert.equal(await svc.ensureStarted(), true)
    await stream(svc, 1, fixture(2 * SR))
    await stream(svc, 2, fixture(Math.round(1.5 * SR), 7000))
    const graph = graphOf(section)

    // ---- play on the null device (fixed clock, captured) and keep the result to compare with the render
    const span = renderSpan(section, { kind: 'all', tailSeconds: 0 })
    assert.ok(span.ok)
    const { startSample, lengthSamples } = span.value
    assert.equal(startSample, 0)
    assert.equal(lengthSamples, c2.start + c2.length)
    await req(svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(svc, { type: 'setGraph', graph })
    await req(svc, { type: 'transport', action: 'locate', position: 0 })
    await req(svc, { type: 'captureStart', frames: lengthSamples })
    await req(svc, { type: 'transport', action: 'play' })
    await req(svc, { type: 'advanceNull', frames: lengthSamples })
    const cap = await req(svc, { type: 'captureRead' })
    await req(svc, { type: 'closeDevice' })
    assert.equal(cap['frames'], lengthSamples)
    assert.ok(Number(cap['peak']) > 0.05, 'playback is not silent')

    // ---- render the WAV twice: byte-identical, and equal to what playback produced
    const jobs = new AudioRenderJobs(svc)
    const render = async (name: string, g: GraphDescription, bits: 24 | 32 = 24): Promise<{ wav: Buffer; id: string }> => {
      const file = path.join(dir, name)
      const p: RenderJobParams = {
        title: 'Mix', file,
        request: { range: { kind: 'selection', start: startSample, end: startSample + lengthSamples }, bitDepth: bits, dither: 'none' },
        sampleRate: SR, startSample, lengthSamples,
        prepare: async () => {
          await req(svc, { type: 'setGraph', graph: g })
          return { ok: true, missing: [], failed: [] }
        },
        openSink: () => plainSink(file)
      }
      const r = jobs.add(p)
      assert.ok(r.ok, r.ok ? '' : r.error)
      await jobs.idle()
      const s = jobs.list().find((j) => j.id === (r as { id: string }).id)!
      assert.equal(s.status, 'done', s.error ?? '')
      return { wav: fs.readFileSync(file), id: s.id }
    }
    const one = await render('one.wav', graph)
    const two = await render('two.wav', graph)
    assert.equal(sha(one.wav), sha(two.wav), 'two renders of the same state are byte-identical')
    assert.equal(one.wav.readUInt32LE(40), lengthSamples * 2 * 3, 'WAV data length matches the arrangement')
    const f32 = await render('f32.wav', graph, 32)
    assert.equal(String(jobs.result(f32.id)!.floatHash), String(cap['floatHash']), 'render equals the real-time path')

    // ---- fader / pan really change the mix
    const flat = apply(section, { op: 'setTrack', id: t1, gainDb: 0, pan: 0 })
    const other = await render('flat.wav', graphOf(flat))
    assert.notEqual(sha(other.wav), sha(one.wav))

    // ---- save and reopen: identical state, identical graph, identical render
    const project = { version: 5, name: 'Journey', music: section }
    const file = path.join(dir, 'journey.mmproj')
    await writeAtomic(file, JSON.stringify(project, null, 2))
    const reopened = JSON.parse(fs.readFileSync(file, 'utf8')) as { music: unknown }
    const read = readMusic(reopened.music)
    assert.equal(read.status, 'ok')
    assert.deepEqual((read as { section: MusicSection }).section, section, 'tracks, clips, tempo, sources, fader and pan restored')
    const again = (read as { section: MusicSection }).section
    assert.equal(serializeGraph(graphOf(again)), serializeGraph(graph))
    const three = await render('three.wav', graphOf(again))
    assert.equal(sha(three.wav), sha(one.wav), 'the reopened project renders the same bytes')
    assert.deepEqual(fs.readdirSync(dir).filter((n) => n.endsWith('.part')), [], 'no partial files left')
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
