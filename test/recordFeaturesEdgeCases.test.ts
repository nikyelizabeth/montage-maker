/**
 * Edge-case coverage for 1.6.13 record features (TEST-coverage-1.6.13-record-features).
 * Complements per-feature suites: capture window / one-undo place, low-latency session-only,
 * track-preset store edges, offline original kept, record-safe/on-signal sanitize + mid-take omit,
 * note-repeat clamps + Labs off.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyMusicCommand,
  emptyMusicSection,
  type MusicCommand,
  type MusicSection,
  type MusicSource
} from '../src/shared/music/model'
import { TempoMap } from '../src/shared/music/timebase'
import {
  RETRO_CAPTURE_UNDO_LABEL,
  RETRO_DEFAULT_GAP_SECONDS,
  RETRO_MAX_TRACKS,
  RetrospectiveMidiRing,
  RetrospectiveMidiRings,
  captureRetrospectiveMidi
} from '../src/shared/music/retrospectiveMidi'
import { parseLowLatency, PdcPoller, type PdcWireNotice } from '../src/main/audioPdc'
import { LOW_LATENCY_PROTOCOL } from '../src/shared/audioProtocol'
import type { AudioReply } from '../src/shared/audioProtocol'
import { lowLatencyLiveTracks, validatePdcNotice } from '../src/shared/music/pdcDisplay'
import {
  TRACK_PRESET_CAPS,
  TRACK_PRESET_STORE_VERSION,
  addTrackPreset,
  capturePreset,
  emptyTrackPresetStore,
  parseTrackPresetStore,
  trackPresetCommand,
  trackPresetProblem,
  type TrackPreset
} from '../src/shared/music/trackPresets'
import { presetSaveAllowed } from '../src/shared/plugins/presets'
import {
  MAX_OFFLINE_STEPS,
  appendStep,
  historyProblem,
  renderHistory,
  type OfflineStep
} from '../src/shared/music/offlineProcess'
import { offlineCommand, planOffline } from '../src/shared/music/clipOffline'
import {
  DEFAULT_RECORD_ON_SIGNAL,
  DEFAULT_SIGNAL_THRESHOLD_DB,
  MAX_SIGNAL_PREROLL_SAMPLES,
  MAX_SIGNAL_THRESHOLD_DB,
  MIN_SIGNAL_THRESHOLD_DB,
  armSafeReasonLabel,
  findSignalTrigger,
  sanitizeRecordOnSignal,
  waitingForSignal
} from '../src/shared/music/recordSafe'
import { recTrackArmPayload, recTrackLiveSettingsPayload } from '../src/renderer/src/store/musicRecord'
import {
  DEFAULT_NOTE_REPEAT,
  NOTE_REPEAT_RATES,
  noteRepeatSetPayload,
  sanitizeNoteRepeat
} from '../src/shared/music/noteRepeat'

const SR = 48000
const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const on = (sample: number, pitch: number, vel = 100) => ({ sample, inputId: 'in-1', bytes: [0x90, pitch, vel] })
const off = (sample: number, pitch: number) => ({ sample, inputId: 'in-1', bytes: [0x80, pitch, 0] })

function audioClipSection(): MusicSection {
  const s = emptyMusicSection(SR)
  s.sources = [
    {
      id: 'm',
      ref: 'C:\\a.wav',
      name: 'a',
      duration: 10,
      channels: 2,
      sampleRate: SR,
      contentHash: 'a'.repeat(64)
    }
  ]
  s.tracks = [
    {
      id: 'a1',
      type: 'audio',
      name: 'Audio 1',
      gainDb: 0,
      pan: 0,
      mute: false,
      solo: false,
      clips: [
        {
          id: 'c1',
          media: { kind: 'music', id: 'm' },
          sourceStart: 0,
          length: 1000,
          start: 100,
          anchor: 'absolute',
          gainDb: 0,
          fadeIn: 0,
          fadeOut: 0
        }
      ]
    }
  ]
  return s
}

function stripPreset(over: Partial<TrackPreset> = {}): TrackPreset {
  return {
    id: 'tp1',
    name: 'Vox',
    kind: 'strip',
    trackType: 'audio',
    savedAt: '2026-11-18T00:00:00Z',
    body: { gainDb: -3, pan: 0 },
    ...over
  }
}

function fakeService(version = LOW_LATENCY_PROTOCOL) {
  const sent: Record<string, unknown>[] = []
  return {
    sent,
    protocolVersion: version,
    request: (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      const onLow = r.type === 'pdcLowLatency' ? r.on === true : false
      return Promise.resolve({
        type: 'reply',
        id: 1,
        ok: true,
        result: {
          totalSamples: 500,
          limited: false,
          replans: 1,
          tracks: [],
          lowLatency: onLow,
          liveSamples: onLow ? 0 : 500
        }
      } as AudioReply)
    },
    addEventListener: () => {},
    addReadyListener: () => () => {}
  }
}

const lowSent = (s: { sent: Record<string, unknown>[] }) =>
  s.sent.filter((r) => r.type === 'pdcLowLatency').map((r) => ({ on: r.on, tracks: r.tracks }))

// --- 1. Retrospective MIDI ---

test('retro: gapSeconds captures only the newest phrase; invalid gap / track / now refuse; ring untouched', () => {
  const ring = new RetrospectiveMidiRing('trk-1', SR)
  ring.push(on(0, 60))
  ring.push(off(SR / 4, 60))
  const later = 5 * SR
  ring.push(on(later, 64))
  ring.push(off(later + SR / 4, 64))
  const before = ring.length

  // Default 2 s gap: phrases 5 s apart → newest only
  const newest = captureRetrospectiveMidi(ring, tempo(), {
    clipId: 'c1',
    trackId: 'trk-1',
    gapSeconds: RETRO_DEFAULT_GAP_SECONDS
  })
  assert.ok(newest.ok)
  if (newest.ok) {
    assert.equal(newest.undoLabel, RETRO_CAPTURE_UNDO_LABEL)
    assert.deepEqual(newest.take.clip.notes.map((n) => n.pitch), [64])
  }

  // Huge gap window: both notes in one capture
  const both = captureRetrospectiveMidi(ring, tempo(), { clipId: 'c2', trackId: 'trk-1', gapSeconds: 10 })
  assert.ok(both.ok)
  if (both.ok) assert.deepEqual(both.take.clip.notes.map((n) => n.pitch), [60, 64])

  assert.equal(captureRetrospectiveMidi(ring, tempo(), { clipId: 'c3', trackId: 'trk-1', gapSeconds: -1 }).ok, false)
  assert.equal(captureRetrospectiveMidi(ring, tempo(), { clipId: 'c3', trackId: 'other' }).ok, false)
  assert.equal(
    captureRetrospectiveMidi(ring, tempo(), { clipId: 'c3', trackId: 'trk-1', nowSample: later }).ok,
    false,
    'nowSample must be after the last packet'
  )
  assert.equal(ring.length, before, 'failed and repeated captures never consume the ring')
})

test('retro: setTracks truncates to RETRO_MAX_TRACKS; invalid ring ctor throws', () => {
  const rings = new RetrospectiveMidiRings(SR)
  const ids = Array.from({ length: RETRO_MAX_TRACKS + 5 }, (_, i) => `t${i + 1}`)
  rings.setTracks(ids)
  assert.equal(rings.trackCount, RETRO_MAX_TRACKS)
  assert.equal(rings.ring(`t${RETRO_MAX_TRACKS + 1}`), undefined)
  assert.throws(() => new RetrospectiveMidiRing('', SR), /Invalid track/)
  assert.throws(() => new RetrospectiveMidiRing('trk-1', 100), /sample rate/)
  assert.throws(() => new RetrospectiveMidiRing('trk-1', SR, 0), /capacity/)
})

// --- 2. Low-latency record mode ---

test('low-latency: armed-track list change re-sends; off restores plan (session state, not project)', async () => {
  const svc = fakeService()
  const out: PdcWireNotice[] = []
  const p = new PdcPoller({ service: svc as never, emit: (n) => out.push(n) })
  assert.deepEqual(await p.setLowLatency(true, ['a', 'b']), { ok: true, applied: true })
  assert.deepEqual(lowSent(svc), [{ on: true, tracks: ['a', 'b'] }])
  assert.equal(out.at(-1)!.lowLatency, true)
  assert.equal(out.at(-1)!.liveSamples, 0)

  // Armed targets changed while mode stays on → new live list goes out (insert bypass plan re-applied by service)
  assert.deepEqual(await p.setLowLatency(true, ['a', 'c']), { ok: true, applied: true })
  assert.deepEqual(lowSent(svc).at(-1), { on: true, tracks: ['a', 'c'] })

  assert.deepEqual(await p.setLowLatency(false, []), { ok: true, applied: true })
  assert.deepEqual(lowSent(svc).at(-1), { on: false, tracks: [] })
  assert.equal(out.at(-1)!.lowLatency, false)
  assert.equal(out.at(-1)!.liveSamples, 500, 'leave restores normal (delayed) PDC total')

  p.dispose()
  assert.deepEqual(parseLowLatency(true, ['x', 'x', 'y']), { on: true, tracks: ['x', 'y'] })
  assert.equal(parseLowLatency(true, Array.from({ length: 257 }, (_, i) => `t${i}`)), null)
  assert.deepEqual(lowLatencyLiveTracks([true, false, true], ['live-a', null, 'live-c']), ['live-a', 'live-c'])
  // Notices never invent project persistence: missing lowLatency defaults off
  const notice = validatePdcNotice({
    totalSamples: 100,
    limited: false,
    tracks: [],
    duringRecording: false,
    changed: false
  })
  assert.equal(notice?.lowLatency, false)
})

// --- 3. Track presets ---

test('track presets: empty store JSON round-trip; bad files refused; CAPS name/inserts; protected plugin state', () => {
  const empty = emptyTrackPresetStore()
  const round = parseTrackPresetStore(JSON.parse(JSON.stringify(empty)))
  assert.deepEqual(round, { version: TRACK_PRESET_STORE_VERSION, presets: [] })

  assert.equal(parseTrackPresetStore(null), null)
  assert.equal(parseTrackPresetStore({ version: TRACK_PRESET_STORE_VERSION, presets: 'nope' }), null)
  assert.equal(parseTrackPresetStore({ version: 99, presets: [] }), null)

  const good = stripPreset()
  assert.equal(trackPresetProblem(good), null)
  assert.notEqual(trackPresetProblem({ ...good, body: { gainDb: -3, pan: 0, color: 'red' } }), null)
  assert.notEqual(
    trackPresetProblem({
      ...good,
      body: {
        gainDb: 0,
        pan: 0,
        inserts: Array.from({ length: TRACK_PRESET_CAPS.inserts + 1 }, (_, i) => ({
          id: `e${i}`,
          type: 'compressor',
          bypass: false,
          mix: 1,
          params: [-24, 4, 12, 150, 6, 2]
        }))
      }
    }),
    null,
    'inserts over CAPS refused'
  )
  assert.equal(capturePreset(emptyMusicSection(SR), 'missing', {
    id: 'tp1',
    name: 'X',
    kind: 'strip',
    savedAt: '2026-11-18T00:00:00Z',
    protectedProject: false,
    profileEncrypted: false
  }).ok, false)
  assert.equal(capturePreset(emptyMusicSection(SR), 'a1', {
    id: 'tp1',
    name: 'x'.repeat(TRACK_PRESET_CAPS.nameLength + 1),
    kind: 'strip',
    savedAt: '2026-11-18T00:00:00Z',
    protectedProject: false,
    profileEncrypted: false
  }).ok, false)

  // Protected-project storage: main decides via profileEncrypted (presetSaveAllowed)
  assert.equal(presetSaveAllowed({ protectedProject: true, profileEncrypted: false }).ok, false)
  assert.equal(presetSaveAllowed({ protectedProject: true, profileEncrypted: true }).ok, true)

  const added = addTrackPreset(empty, good)
  assert.equal(added.ok, true)
  if (!added.ok) return
  const again = addTrackPreset(added.store, { ...good, id: 'tp2' }, false)
  assert.equal(again.ok, false)
  if (!again.ok) assert.equal(again.exists, true)
})

test('track presets: capture→parse→apply is one batch undo; strip omits instrument', () => {
  let s = emptyMusicSection(SR)
  const run = (c: MusicCommand): void => {
    const r = applyMusicCommand(s, c)
    assert.equal(r.ok, true, JSON.stringify(r))
    if (r.ok) s = r.section
  }
  run({ op: 'addTrack', id: 'a1', name: 'Lead', type: 'audio' })
  run({ op: 'setTrack', id: 'a1', gainDb: -6, pan: 0.2 })
  const cap = capturePreset(s, 'a1', {
    id: 'tp1',
    name: 'Lead strip',
    kind: 'strip',
    savedAt: '2026-11-18T00:00:00Z',
    protectedProject: false,
    profileEncrypted: false
  })
  assert.equal(cap.ok, true)
  if (!cap.ok) return
  assert.equal('instrument' in cap.preset.body, false)
  const wire = parseTrackPresetStore({ version: 1, presets: [JSON.parse(JSON.stringify(cap.preset))] })
  assert.ok(wire)
  const apply = trackPresetCommand(s, wire!.presets[0]!, { kind: 'new', trackId: 'a2', name: 'Copy' }, () => 'n1')
  assert.equal(apply.ok, true)
  if (!apply.ok) return
  assert.equal(apply.command.op, 'batch')
  const after = applyMusicCommand(s, apply.command)
  assert.equal(after.ok, true)
  if (!after.ok) return
  assert.equal(after.section.tracks.find((t) => t.id === 'a2')?.gainDb, -6)
})

// --- 4. Offline clip processing ---

test('offline: MAX steps refuse; renderHistory leaves original untouched; command keeps base media', () => {
  const original = [Float32Array.from([0.1, -0.2, 0.3]), Float32Array.from([0.05, -0.1, 0.15])]
  const snapshot = original.map((c) => Float32Array.from(c))
  const step: OfflineStep = { id: 'g1', enabled: true, op: { type: 'gain', db: 6 } }
  const out = renderHistory(original, SR, [step])
  assert.notEqual(out[0]![0], original[0]![0])
  assert.deepEqual([...original[0]!], [...snapshot[0]!], 'original PCM never mutated')

  const full = Array.from({ length: MAX_OFFLINE_STEPS }, (_, i) => ({
    id: `s${i}`,
    enabled: true,
    op: { type: 'gain' as const, db: 0 }
  }))
  assert.equal(historyProblem(full), null)
  assert.equal(appendStep(full, 'extra', { type: 'gain', db: 1 }).ok, false)
  assert.match(historyProblem([...full, { id: 'x', enabled: true, op: { type: 'gain', db: 0 } }]) ?? '', /up to/)

  const section = audioClipSection()
  const plan = planOffline(section, 'c1', [step])
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.plan.offline.base.media.id, 'm')
  const made: MusicSource = {
    id: 'proc',
    ref: 'C:\\proc.wav',
    name: 'Processed a',
    duration: plan.plan.outputLength / SR,
    channels: 2,
    sampleRate: SR,
    contentHash: 'b'.repeat(64)
  }
  const cmd = offlineCommand(plan.plan, made)
  assert.ok(!('reason' in cmd))
  if ('reason' in cmd) return
  assert.equal(cmd.op, 'setClipOffline')
  assert.equal(cmd.offline?.base.media.id, 'm', 'original source id kept in offline.base')
  const applied = applyMusicCommand(section, cmd)
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  assert.ok(applied.section.sources?.some((src) => src.id === 'm'), 'original source still in project')
  const clip = applied.section.tracks[0]?.clips?.[0]
  assert.ok(clip, 'processed clip present')
  if (!clip) return
  assert.equal(clip.media.id, 'proc')
  assert.equal(clip.offline?.base.media.id, 'm')
})

// --- 5. Record-safe + record-on-signal ---

test('record-safe/on-signal: sanitize clamps; empty/NaN trigger; mid-take omits settings; arm labels', () => {
  assert.deepEqual(sanitizeRecordOnSignal(null), { ...DEFAULT_RECORD_ON_SIGNAL })
  const clamped = sanitizeRecordOnSignal({
    enabled: true,
    thresholdDb: -999,
    preRollSamples: MAX_SIGNAL_PREROLL_SAMPLES + 50
  })
  assert.equal(clamped.enabled, true)
  assert.equal(clamped.thresholdDb, MIN_SIGNAL_THRESHOLD_DB)
  assert.equal(clamped.preRollSamples, MAX_SIGNAL_PREROLL_SAMPLES)
  assert.equal(sanitizeRecordOnSignal({ enabled: false, thresholdDb: 12, preRollSamples: 0 }).thresholdDb, MAX_SIGNAL_THRESHOLD_DB)

  assert.equal(findSignalTrigger([], DEFAULT_SIGNAL_THRESHOLD_DB, 10), null)
  const early = new Float32Array([0.9, 0.1, 0.1])
  assert.deepEqual(findSignalTrigger(early, -6, 100), { triggerAt: 0, keepFrom: 0 })
  const withNaN = new Float32Array([Number.NaN, Number.NaN, 0.5])
  assert.equal(findSignalTrigger(withNaN, -12, 1)?.triggerAt, 2)

  assert.equal(waitingForSignal(undefined, true), false)
  assert.equal(waitingForSignal({ ...DEFAULT_RECORD_ON_SIGNAL, enabled: true }, false), false)
  assert.equal(waitingForSignal({ ...DEFAULT_RECORD_ON_SIGNAL, enabled: true }, true), true)

  assert.equal(armSafeReasonLabel('record-safe')?.includes('Record-safe'), true)
  assert.equal(armSafeReasonLabel('inactive')?.includes('active'), true)
  assert.equal(armSafeReasonLabel('no device')?.includes('input'), true)
  assert.equal(armSafeReasonLabel('no input assigned')?.includes('input'), true)

  // Armed-track updates while recording: recordSafe may change; recordOnSignal never mid-take
  const midArm = recTrackArmPayload(
    true,
    { recordSafe: false, recordOnSignal: { enabled: true, thresholdDb: -18, preRollSamples: 100 } },
    true,
    true
  )
  assert.deepEqual(midArm, { armed: true, recordSafe: false })
  assert.equal('recordOnSignal' in midArm, false)
  const midLive = recTrackLiveSettingsPayload(
    { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -24, preRollSamples: 480 } },
    true
  )
  assert.deepEqual(midLive, { recordSafe: true })
})

// --- 6. Note repeat ---

test('note repeat: swing/gate rounded+clamped; Labs off forces enabled false; bad bpm/track sanitized', () => {
  const s = sanitizeNoteRepeat({
    enabled: true,
    rate: '1/32',
    swing: 33.7,
    gate: 12.2,
    velocityFollow: true,
    fixedVelocity: 90,
    levels: 'velocity'
  })
  assert.equal(s.swing, 34)
  assert.equal(s.gate, 12)
  assert.equal(s.rate, '1/32')
  assert.ok((NOTE_REPEAT_RATES as readonly string[]).includes(s.rate))

  assert.deepEqual(sanitizeNoteRepeat([]), { ...DEFAULT_NOTE_REPEAT })
  assert.deepEqual(sanitizeNoteRepeat('nope'), { ...DEFAULT_NOTE_REPEAT })

  const live = noteRepeatSetPayload(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/8', swing: 50, gate: 80 },
    { labsOn: true, trackId: 'trk-2', bpm: 140 }
  )
  assert.equal(live.enabled, true)
  assert.equal(live.trackId, 'trk-2')
  assert.equal(live.bpm, 140)

  const labsOff = noteRepeatSetPayload(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/8', swing: 50, gate: 80 },
    { labsOn: false, trackId: 'trk-2', bpm: 140 }
  )
  assert.equal(labsOff.enabled, false)
  assert.equal(labsOff.trackId, '', 'Labs off = no effect on the engine')
  assert.equal(labsOff.swing, 50)
  assert.equal(labsOff.gate, 80)

  const bad = noteRepeatSetPayload(DEFAULT_NOTE_REPEAT, { labsOn: true, trackId: null, bpm: Number.NaN })
  assert.equal(bad.enabled, false)
  assert.equal(bad.trackId, '')
  assert.equal(bad.bpm, 120)
})
