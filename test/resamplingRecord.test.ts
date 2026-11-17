import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { recordingCommands, type RecordedFile } from '../src/shared/music/recordedTakes'
import { checkRecordSource, convertSamples, PENDING_TARGET_ID, placementAtProjectRate, recordSourceKey, recordSourceOptions, recordSourceSpec, sameRecordSource, sourceFromSpec, startForEngine, stripSourceOptions, stripSourceSpec, type RecordSource } from '../src/shared/music/recordRouting'
import { RECORD_SOURCE_PROTOCOL, requiredVersion, validateRecStatus, validateRequest } from '../src/shared/audioProtocol'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'
import { isEncryptedBuffer } from '../src/main/crypto'
import { RecordingStore, type Protection } from '../src/main/recordingStore'

let n = 0
const id = (): string => `id${++n}`
const file = (over: Partial<RecordedFile> = {}): RecordedFile => ({ file: 'C:\\rec\\a.wav', timelinePos: 44100, frames: 88200, channels: 2, sampleRate: 44100, cycle: 0, ...over })

function section(): MusicSection {
  let s = emptyMusicSection()
  const add = (cmd: Parameters<typeof applyMusicCommand>[1]): void => { const r = applyMusicCommand(s, cmd); assert.ok(r.ok, r.ok ? '' : r.reason); s = r.section }
  add({ op: 'addTrack', id: 'vox', name: 'Vox' })
  add({ op: 'addTrack', id: 'gtr', name: 'Guitar' })
  add({ op: 'addTrack', id: 'print', name: 'Print' })
  add({ op: 'addTrack', id: 'busA', name: 'Bus A', type: 'bus' })
  return { ...s, tracks: s.tracks.map((t) => t.id === 'vox' ? { ...t, output: { to: 'busA' } } : t) } as MusicSection
}

test('convertSamples is exact rational rounding at any length and survives a round trip within one sample', () => {
  assert.equal(convertSamples(44100, 44100, 48000), 48000)
  assert.equal(convertSamples(1, 48000, 44100), 1) // 0.91875 -> 1
  assert.equal(convertSamples(-44100, 44100, 96000), -96000)
  const big = 2 ** 50 + 12345
  assert.equal(convertSamples(big, 48000, 48000), big)
  for (const p of [0, 1, 7, 1234567, 2 ** 40 + 3]) {
    for (const [a, b] of [[48000, 44100], [44100, 96000], [192000, 44100]] as const) {
      assert.ok(Math.abs(convertSamples(convertSamples(p, a, b), b, a) - p) <= Math.ceil(a / b), `${p} ${a}->${b}`)
    }
  }
  assert.throws(() => convertSamples(1.5, 48000, 44100))
  assert.throws(() => convertSamples(1, 0, 44100))
})

test('record start goes to the engine in device samples only when the rates differ', () => {
  const s = { window: { punchIn: 48000, punchOut: 96000, loopStart: 0, loopEnd: 192000 }, playFrom: 24000 }
  assert.equal(startForEngine(s, 48000, 48000), s)
  assert.equal(startForEngine(s, 48000, null), s)
  assert.deepEqual(startForEngine(s, 48000, 44100), { window: { punchIn: 44100, punchOut: 88200, loopStart: 0, loopEnd: 176400 }, playFrom: 22050 })
  assert.deepEqual(startForEngine({ window: {}, playFrom: 0 }, 48000, 96000).window, {})
})

test('a take recorded at 44.1 kHz in a 48 kHz project is added at project positions; the source keeps 44.1 kHz', () => {
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id)
  assert.equal(plan.clips, 1)
  assert.match(plan.problems[0]!, /44100 Hz.*48000 Hz/)
  const r = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: plan.commands })
  assert.ok(r.ok)
  const c = r.section.tracks[0]!.clips![0]!
  assert.equal(c.start, 48000)
  assert.equal(c.length, 96000)
  assert.equal(r.section.sources![0]!.sampleRate, 44100)
  assert.equal(r.section.sources![0]!.duration, 2)
})

test('compensation is applied in device samples before conversion; loop passes stay seamless after conversion', () => {
  const comp = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ timelinePos: 441 })] }], id, 882)
  const r = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: comp.commands })
  assert.ok(r.ok)
  const c = r.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.start, c.sourceStart, c.length], [0, 480, 96000 - 480])
  // three passes of 1001 device frames each, back to back: converted ends meet the next start exactly
  const parts = [0, 1001, 2002].map((s) => placementAtProjectRate({ start: s, sourceStart: 0, length: 1001 }, 44100, 48000))
  for (let i = 0; i + 1 < parts.length; i++) assert.equal(parts[i]!.start + parts[i]!.length, parts[i + 1]!.start)
})

test('record sources: inputs, tracks, buses and master with the feedback rule', () => {
  const s = section()
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'input', channels: [0, 1] }, 2), { ok: true, silenceTarget: false })
  assert.equal(checkRecordSource(s, 'print', { kind: 'input', channels: [2] }, 2).ok, false)
  assert.equal(checkRecordSource(s, 'print', { kind: 'input', channels: [0, 0] }, 2).ok, false)
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'track', id: 'vox' }, 0), { ok: true, silenceTarget: false })
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'bus', id: 'busA' }, 0), { ok: true, silenceTarget: false })
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'master' }, 0), { ok: true, silenceTarget: true })
  const self = checkRecordSource(s, 'vox', { kind: 'track', id: 'vox' }, 0)
  assert.ok(!self.ok && /own output/.test(self.reason))
  const loop = checkRecordSource(s, 'vox', { kind: 'bus', id: 'busA' }, 0)
  assert.ok(!loop.ok && /feed back/.test(loop.reason))
  assert.equal(checkRecordSource(s, 'busA', { kind: 'master' }, 0).ok, false, 'only audio tracks record')
  assert.equal(checkRecordSource(s, 'print', { kind: 'bus', id: 'vox' }, 0).ok, false, 'a track is not a bus')
  const rows = recordSourceOptions(s, 'vox', 2)
  assert.deepEqual(rows.map((r) => r.label), ['Input 1', 'Input 2', 'Inputs 1+2', 'Vox', 'Guitar', 'Print', 'Bus A', 'Master'])
  assert.deepEqual(rows.filter((r) => r.disabledReason).map((r) => r.label), ['Vox', 'Bus A'])
})

test('picker strips without a track yet record onto a new empty track; layout specs map back to sources', () => {
  const s = section()
  // no target yet: every source allowed (nothing feeds the new track), master print carries no silence, no stand-in row
  const rows = stripSourceOptions(s, null, 1)
  assert.ok(rows.every((r) => r.disabledReason === undefined))
  assert.ok(!rows.some((r) => r.source.kind === 'track' && r.source.id === PENDING_TARGET_ID))
  assert.deepEqual(stripSourceSpec(s, null, { kind: 'master' }, 0), { ok: true, spec: { source: 'master' } })
  assert.deepEqual(stripSourceSpec(s, null, { kind: 'bus', id: 'busA' }, 0), { ok: true, spec: { source: 'bus', id: 'busA' } })
  assert.equal(stripSourceSpec(s, null, { kind: 'input', channels: [1] }, 1).ok, false)
  // an existing target keeps the feedback rule
  assert.equal(stripSourceSpec(s, 'vox', { kind: 'bus', id: 'busA' }, 0).ok, false)
  assert.deepEqual(sourceFromSpec([0, 1]), { kind: 'input', channels: [0, 1] })
  assert.deepEqual(sourceFromSpec({ source: 'master', silence: 'print' }), { kind: 'master' })
  assert.deepEqual(sourceFromSpec({ source: 'bus', id: 'busA' }), { kind: 'bus', id: 'busA' })
  for (const bad of [[], [-1], [0.5], null, 'x', { source: 'track' }, { source: 'other', id: 'a' }]) assert.equal(sourceFromSpec(bad), null, JSON.stringify(bad))
})

test('record source specs: refused sources never produce a spec; a master print names its own track to silence', () => {
  const s = section()
  assert.deepEqual(recordSourceSpec(s, 'print', { kind: 'input', channels: [0, 1] }, 2), { ok: true, spec: [0, 1] })
  assert.deepEqual(recordSourceSpec(s, 'print', { kind: 'track', id: 'vox' }, 0), { ok: true, spec: { source: 'track', id: 'vox' } })
  assert.deepEqual(recordSourceSpec(s, 'print', { kind: 'bus', id: 'busA' }, 0), { ok: true, spec: { source: 'bus', id: 'busA' } })
  assert.deepEqual(recordSourceSpec(s, 'print', { kind: 'master' }, 0), { ok: true, spec: { source: 'master', silence: 'print' } })
  const refusedCases: [string, RecordSource][] = [['vox', { kind: 'bus', id: 'busA' }], ['vox', { kind: 'track', id: 'vox' }], ['print', { kind: 'input', channels: [3] }]]
  for (const [target, src] of refusedCases) {
    const r = recordSourceSpec(s, target, src, 2)
    assert.equal(r.ok, false, `${target} <- ${JSON.stringify(src)} refused`)
  }
  // folders have no output of their own: never offered as a source
  const withFolder = { ...s, tracks: [...s.tracks, { ...s.tracks[3]!, id: 'fold', name: 'Folder', type: 'folder' }] } as MusicSection
  assert.ok(!recordSourceOptions(withFolder, 'print', 0).some((o) => o.label === 'Folder'))
  assert.equal(recordSourceSpec(withFolder, 'print', { kind: 'bus', id: 'fold' }, 0).ok, false)
  assert.ok(sameRecordSource({ kind: 'input', channels: [0, 1] }, { kind: 'input', channels: [0, 1] }))
  assert.ok(!sameRecordSource({ kind: 'track', id: 'a' }, { kind: 'bus', id: 'a' }))
  assert.equal(recordSourceKey({ kind: 'bus', id: 'busA' }), 'bus:busA')
})

test('protocol 39: recConfigure source specs are validated and need 39 only when used; status carries tap latency', () => {
  const ok = (tracks: unknown): boolean => validateRequest({ type: 'recConfigure', id: 1, tracks }).ok
  assert.ok(ok([[0], { source: 'track', id: 'vox' }, { source: 'bus', id: 'busA' }, { source: 'master', silence: 'print' }, { source: 'master' }]))
  assert.ok(!ok([{ source: 'track' }]), 'track needs an id')
  assert.ok(!ok([{ source: 'master', id: 'x' }]), 'master takes no id')
  assert.ok(!ok([{ source: 'track', id: 'vox', silence: 'print' }]), 'only a master print silences')
  assert.ok(!ok([{ source: 'track', id: '@master' }]), 'reserved id')
  assert.ok(!ok([{ source: 'input', id: 'x' }]), 'unknown kind')
  assert.ok(!ok([{ source: 'master', extra: 1 }]), 'unknown field')
  assert.ok(!ok([{ source: 'track', id: 'x'.repeat(129) }]), 'id too long')
  assert.equal(requiredVersion('recConfigure', { tracks: [[0], [1]] }), 5)
  assert.equal(requiredVersion('recConfigure', { tracks: [[0], { source: 'master' }] }), RECORD_SOURCE_PROTOCOL)
  const status = { recording: false, deviceInputs: 0, samplePosition: 0, startPosition: 0, sinkDroppedFrames: 0, tracks: [{ armed: true, gain: 1, monitor: 'off', peak: 0, clipped: false, clippedSamples: 0, recordedFrames: 0, lostFrames: 0, source: 'master', tapLatency: 300 }] }
  assert.ok(validateRecStatus(status).ok)
  assert.ok(validateRecStatus({ ...status, sourceLost: true }).ok)
  assert.ok(!validateRecStatus({ ...status, tracks: [{ ...status.tracks[0], tapLatency: -1 }] }).ok)
  assert.ok(!validateRecStatus({ ...status, tracks: [{ ...status.tracks[0], source: 'bus' }] }).ok)
})

// Internal sources (bus/master) still open the take through RecordingStore.begin; sealing follows the protection() flag,
// not the engine source kind. This proves a protected-project bus/master take never leaves plaintext PCM on disk.
test('a take of an internal source (bus/master) in a protected project is sealed by RecordingStore', async () => {
  const work = mkdtempSync(path.join(tmpdir(), 'mm-resamp-prot-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const prot: Protection = { protected: true, domain, key: () => key }
    const store = new RecordingStore(work, () => prot)
    // Same store path AudioRecordingController uses for every armed strip, including bus/master taps.
    const w = await store.begin({ sampleRate: 48000, channels: [2], startPosition: 0, needsPlacement: true })
    assert.equal(recordSourceSpec(section(), 'print', { kind: 'bus', id: 'busA' }, 0).ok, true)
    assert.equal(recordSourceSpec(section(), 'print', { kind: 'master' }, 0).ok, true)
    const pcm = new Float32Array(256 * 2)
    for (let i = 0; i < pcm.length; i++) pcm[i] = (i + 1) / 65536
    const marker = Buffer.alloc(8)
    marker.writeFloatLE(pcm[0]!, 0)
    marker.writeFloatLE(pcm[1]!, 4)
    await w.write(0, 0, pcm)
    const j = await w.finish()
    assert.equal(j.protected, true)
    assert.equal(j.domain, domain)
    const track = path.join(work, w.id, 't0.mmrec')
    const raw = readFileSync(track)
    assert.equal(raw.includes(marker), false, 'plaintext internal-source PCM must not appear on disk')
    // MMREC1 header (16) + length (4) then the sealed body.
    assert.ok(isEncryptedBuffer(raw.subarray(20, 20 + raw.readUInt32LE(16))), 'record body must be sealed')
    const files: string[] = []
    const walk = (d: string): void => {
      for (const n of readdirSync(d)) {
        const f = path.join(d, n)
        if (statSync(f).isDirectory()) walk(f)
        else files.push(f)
      }
    }
    walk(work)
    for (const f of files) {
      if (f.endsWith('take.json')) continue
      assert.equal(readFileSync(f).includes(marker), false, `plaintext in ${f}`)
    }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('a track that recorded an internal source is placed by its own tap latency, not the device round trip', () => {
  const plan = recordingCommands(emptyMusicSection(), 48000, [
    { track: 0, takes: [file({ sampleRate: 48000, timelinePos: 48000, frames: 48000 })] },
    { track: 1, takes: [file({ sampleRate: 48000, timelinePos: 48000, frames: 48000 })], compensation: 300 },
    { track: 2, takes: [file({ sampleRate: 48000, timelinePos: 48000, frames: 48000 })], compensation: 0 }
  ], id, 1000)
  const r = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: plan.commands })
  assert.ok(r.ok)
  assert.deepEqual(r.section.tracks.map((t) => t.clips![0]!.start), [47000, 47700, 48000])
})

// The real service (test hooks, manual null clock, no inputs): track "a" (DC 0.25) recorded through its tap, and a master print
// that leaves its own track "b" (DC 0.5) out of the mix. Peaks prove the right signal reached each recorder track.
const svcOpts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
test('real service: record a track tap and a master print with the target silenced (protocol 39)', { skip: svcOpts ? false : 'native binary not built', timeout: 60000 }, async () => {
  const svc = new AudioService({ ...svcOpts!, args: [...(svcOpts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const req = async (r: Parameters<AudioService['request']>[0]): Promise<Record<string, unknown>> => {
    const reply = await svc.request(r)
    assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req({ type: 'setGraph', graph: { tracks: [
      { id: 'a', clips: [{ start: 0, length: 96000, source: { kind: 'dc', amp: 0.25 } }] },
      { id: 'b', clips: [{ start: 0, length: 96000, source: { kind: 'dc', amp: 0.5 } }] }
    ] } })
    const bad = await svc.request({ type: 'recConfigure', tracks: [{ source: 'track', id: 'nope' }] })
    assert.ok(!bad.ok && /not in the playing project/.test(bad.error))
    const self = await svc.request({ type: 'recConfigure', tracks: [{ source: 'track', id: 'b' }, { source: 'master', silence: 'b' }] })
    assert.ok(!self.ok && /cannot be silenced/.test(self.error), 'a tapped track is never silenced')
    await req({ type: 'recConfigure', tracks: [{ source: 'track', id: 'a' }, { source: 'master', silence: 'b' }] })
    await req({ type: 'recTrack', track: 0, armed: true })
    await req({ type: 'recTrack', track: 1, armed: true })
    await req({ type: 'transport', action: 'play' })
    await req({ type: 'recStart' })
    // The service's periodic status event consumes the peaks (RecEngine readPeak); under load it can run between the advance and
    // our recStatus, so advance again until the read sees the block's peaks.
    const advanceAndRead = async (frames: number, track: number): Promise<ReturnType<typeof validateRecStatus>> => {
      let s = validateRecStatus({})
      for (let i = 0; i < 5; i++) {
        await req({ type: 'advanceNull', frames })
        s = validateRecStatus(await req({ type: 'recStatus' }))
        if (s.ok && s.value.tracks[track]!.peak > 0) break
      }
      return s
    }
    const st = await advanceAndRead(8192, 1)
    assert.ok(st.ok)
    const [ta, tm] = st.value.tracks
    assert.equal(ta!.source, 'track')
    assert.equal(tm!.source, 'master')
    assert.equal(ta!.tapLatency, 0)
    assert.ok(ta!.recordedFrames >= 4096 && tm!.recordedFrames === ta!.recordedFrames, `recorded ${ta!.recordedFrames} / ${tm!.recordedFrames}`)
    // centre pan at the default -3 dB law: 0.25 * 0.7071; the master carries only "a" (b is silenced)
    assert.ok(Math.abs(ta!.peak - 0.25 * Math.SQRT1_2) < 1e-3, `a peak ${ta!.peak}`)
    assert.ok(Math.abs(tm!.peak - 0.25 * Math.SQRT1_2) < 1e-3, `master print peak ${tm!.peak} (b would add 0.35)`)
    await req({ type: 'recStop' })
    // after the take b is back in the mix: the taps stay for the meters, the print silence ends (recEndSilence)
    const after = await advanceAndRead(4096, 1)
    assert.ok(after.ok && Math.abs(after.value.tracks[1]!.peak - 0.75 * Math.SQRT1_2) < 1e-3, `master meter after the take ${after.ok ? after.value.tracks[1]!.peak : ''}`)
  } finally { await svc.stop() }
})

// The native fixtures of the record tap (rec_test.cpp, built by npm run build:native): a tone on A recorded onto B equals A's
// post-fader output sample-exact, the master print equals a bounce with the target silent, PDC alignment, slot reuse.
const recExe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-rec-test.exe' : 'mm-rec-test')
test('native record tap fixtures pass', { skip: fs.existsSync(recExe) ? false : 'native rec test program not built', timeout: 60000 }, () => {
  const r = spawnSync(recExe, [], { encoding: 'utf8', timeout: 55000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  for (const part of ['record tap: configure and controller rules', 'record tap: track A onto track B is A\'s post-fader output, block 4096', 'record tap: a bus return',
    'record tap: master print onto B equals a bounce with B silent, block 4096', 'a source removed from the graph is never replaced', 'placement latency follows plugin delay compensation'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
