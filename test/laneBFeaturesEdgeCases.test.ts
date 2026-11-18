/**
 * Edge-case coverage for 1.6.12/1.6.13 Lane B features (TEST-coverage-1.6.12-laneb-features).
 * Complements the per-feature suites: undo labels, Labs-off, JSON round-trip, bad input, empty project.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyMusicCommand,
  commandLabel,
  emptyMusicSection,
  readMusic,
  type MusicSection
} from '../src/shared/music/model'
import { canArmRecordSafe } from '../src/shared/music/recordSafe'
import { bulkInactivePlan, withoutInactiveTracks } from '../src/shared/music/inactiveTracks'
import {
  DEFAULT_NOTE_REPEAT,
  NoteRepeatScheduler,
  noteRepeatStepMs,
  planNoteRepeatHits,
  sanitizeNoteRepeat
} from '../src/shared/music/noteRepeat'
import {
  buildSamplePencilOp,
  samplePencilZoomReady
} from '../src/shared/music/samplePencil'
import {
  planSyncedSamplePreview,
  samplePreviewNeedsStretch,
  sanitizeSamplePreviewToggles
} from '../src/shared/music/samplePreview'
import {
  AUTOMATION_FOLLOW_LABS_ID,
  AUTOMATION_FOLLOW_UNDO_MIDI_MOVE,
  attachAutomationFollow
} from '../src/shared/music/automationFollow'
import {
  planWriteCurrentValues,
  resolveWriteRange
} from '../src/shared/music/automationWriteSelection'
import { AUTOMATION_WRITE_SELECTION_LABS_ID } from '../src/shared/music/automationWriteSelection'
import { historyProblem } from '../src/shared/music/offlineProcess'
import { planOffline } from '../src/shared/music/clipOffline'
import { offlineKey, isOfflineNeutral } from '../src/shared/music/clipOfflineCore'
import { TempoMap } from '../src/shared/music/timebase'
import { nextShuttle, resetShuttleForTests, setShuttleKHeld, SHUTTLE_RATES } from '../src/renderer/src/store/shuttle'
import {
  automationFollowActive,
  wrapAutomationFollow
} from '../src/renderer/src/store/automationFollow'
import { writeAutomationSelectionActive } from '../src/renderer/src/store/automationWriteSelection'
import {
  KEYMAP_FILE_MAX_CHARS,
  exportKeymapFile,
  previewKeymapFile,
  stateFromFilePreset
} from '../src/shared/shortcuts'
import * as store from '../src/renderer/src/store/project'
import { isHistoryOpen, setHistoryOpen } from '../src/renderer/src/store/historyPanel'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const SR = 48000

function audioSection(extraTrack: Partial<MusicSection['tracks'][0]> = {}): MusicSection {
  const s = emptyMusicSection(SR)
  s.tracks = [
    {
      id: 'a1',
      type: 'audio',
      name: 'Audio 1',
      gainDb: 0,
      pan: 0,
      mute: false,
      solo: false,
      clips: [],
      ...extraTrack
    }
  ]
  return s
}

function clipSection(): MusicSection {
  const s = emptyMusicSection(SR)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }]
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

function stubLabsLocalStorage(ids: Record<string, boolean>): void {
  const storeMap: Record<string, string> = {
    'montage.labs.flags': JSON.stringify(ids)
  }
  const ls = {
    getItem: (k: string) => (k in storeMap ? storeMap[k]! : null),
    setItem: (k: string, v: string) => {
      storeMap[k] = String(v)
    },
    removeItem: (k: string) => {
      delete storeMap[k]
    }
  }
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true })
}

// --- 1. record-safe + record-on-signal ---

test('record-safe: readMusic round-trip keeps optional fields absent; refuses bad types', () => {
  const plain = audioSection()
  const wire = JSON.parse(JSON.stringify(plain))
  assert.equal(readMusic(wire).status, 'ok')
  assert.equal('recordSafe' in (readMusic(wire) as { section: MusicSection }).section.tracks[0]!, false)

  const withFlags = applyMusicCommand(plain, { op: 'setRecordSafe', id: 'a1', safe: true })
  assert.equal(withFlags.ok, true)
  if (!withFlags.ok) return
  const withSig = applyMusicCommand(withFlags.section, {
    op: 'setRecordOnSignal',
    id: 'a1',
    settings: { enabled: true, thresholdDb: -24, preRollSamples: 480 }
  })
  assert.equal(withSig.ok, true)
  if (!withSig.ok) return
  const round = readMusic(JSON.parse(JSON.stringify(withSig.section)))
  assert.equal(round.status, 'ok')
  if (round.status !== 'ok') return
  assert.equal(round.section.tracks[0]!.recordSafe, true)
  assert.deepEqual(round.section.tracks[0]!.recordOnSignal, {
    enabled: true,
    thresholdDb: -24,
    preRollSamples: 480
  })

  const badSafe = JSON.parse(JSON.stringify(plain))
  badSafe.tracks[0].recordSafe = 'yes'
  assert.notEqual(readMusic(badSafe).status, 'ok')
  const badSig = JSON.parse(JSON.stringify(plain))
  badSig.tracks[0].recordOnSignal = { enabled: true, thresholdDb: 50, preRollSamples: 0 }
  assert.notEqual(readMusic(badSig).status, 'ok')
})

test('record-safe: commandLabel + empty section refuse without throw', () => {
  assert.equal(commandLabel({ op: 'setRecordSafe', id: 'a1', safe: true }), 'Change record-safe')
  assert.equal(
    commandLabel({
      op: 'setRecordOnSignal',
      id: 'a1',
      settings: { enabled: false, thresholdDb: -24, preRollSamples: 0 }
    }),
    'Change record-on-signal'
  )
  const empty = emptyMusicSection(SR)
  assert.equal(empty.tracks.length, 0)
  assert.equal(applyMusicCommand(empty, { op: 'setRecordSafe', id: 'a1', safe: true }).ok, false)
  assert.equal(
    applyMusicCommand(empty, {
      op: 'setRecordOnSignal',
      id: 'a1',
      settings: { enabled: true, thresholdDb: -20, preRollSamples: 0 }
    }).ok,
    false
  )
})

test('record-safe: inactive wins over record-safe in canArmRecordSafe', () => {
  const r = canArmRecordSafe({ hasInput: true, deviceOpen: true, recordSafe: true, inactive: true })
  assert.equal(r.ok, false)
  assert.equal(r.reason, 'inactive')
})

// --- 2. note repeat ---

test('note repeat: sanitize clamps swing/gate/velocity; unknown levels → default; bpm 0 safe', () => {
  const s = sanitizeNoteRepeat({
    enabled: true,
    rate: '1/8',
    swing: 999,
    gate: -5,
    velocityFollow: false,
    fixedVelocity: 200,
    levels: 'banana'
  })
  assert.equal(s.swing, 100)
  assert.equal(s.gate, 1) // clamp floor
  assert.equal(s.fixedVelocity, DEFAULT_NOTE_REPEAT.fixedVelocity)
  assert.equal(s.levels, DEFAULT_NOTE_REPEAT.levels)
  assert.equal(noteRepeatStepMs('1/4', 0), 500)
  assert.equal(noteRepeatStepMs('1/4', Number.NaN), 500)
  const fixed = planNoteRepeatHits(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, velocityFollow: false, fixedVelocity: 40, rate: '1/4', gate: 50 },
    { pitch: 60, velocity: 100, bpm: 120, holdMs: 600 }
  )
  assert.ok(fixed.length >= 1)
  assert.equal(fixed[0]!.velocity, 40)
})

test('note repeat: NoteRepeatScheduler disabled emits one noteOn; dispose clears timers', async () => {
  const events: Array<{ kind: string; pitch: number }> = []
  const sch = new NoteRepeatScheduler((e) => events.push({ kind: e.kind, pitch: e.pitch }))
  sch.start({ ...DEFAULT_NOTE_REPEAT, enabled: false }, 60, 100, 120)
  assert.deepEqual(events, [{ kind: 'noteOn', pitch: 60 }])
  sch.dispose()
  events.length = 0
  sch.start({ ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/16', gate: 50 }, 61, 90, 120)
  sch.stop()
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(events.every((e) => e.pitch === 61 || e.kind === 'noteOff'), true)
  sch.dispose()
})

// --- 3. sample pencil ---

test('sample pencil: zoom gate on empty/undefined pps; offline history round-trip with pencil step', () => {
  assert.equal(samplePencilZoomReady(undefined as unknown as number), false)
  assert.equal(samplePencilZoomReady(0), false)
  const s = clipSection()
  const op = buildSamplePencilOp([{ at: 0, channel: 0, values: [0.1, -0.1] }])
  const history = [{ id: 'sp1', enabled: true, op }]
  const key = offlineKey(
    { id: 'm', contentHash: 'a'.repeat(64) },
    { media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000 },
    SR,
    history
  )
  const offline = {
    base: { media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length: 1000 },
    history,
    key
  }
  const r = applyMusicCommand(s, {
    op: 'setClipOffline',
    id: 'c1',
    media: { kind: 'music', id: 'm' },
    sourceStart: 0,
    length: 1000,
    offline
  })
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(commandLabel({ op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, offline }), 'Process clip offline')
  const round = readMusic(JSON.parse(JSON.stringify(r.section)))
  assert.equal(round.status, 'ok')
  if (round.status !== 'ok') return
  assert.equal(round.section.tracks[0]!.clips![0]!.offline?.history[0]?.op.type, 'samplePencil')

  const corrupt = JSON.parse(JSON.stringify(r.section))
  corrupt.tracks[0].clips[0].offline.history[0].op.strokes = [{ at: -1, channel: 0, values: [0] }]
  assert.notEqual(readMusic(corrupt).status, 'ok')
})

// --- 4. synced sample preview ---

test('sample preview: both sync on; empty toggles; neutral when ratio 1 and semitones 0', () => {
  assert.deepEqual(sanitizeSamplePreviewToggles({}), { syncTempo: false, syncKey: false })
  const both = planSyncedSamplePreview(
    { syncTempo: true, syncKey: true },
    { bpm: 100, keyRoot: 0 },
    { bpm: 150, keyRoot: 2 }
  )
  assert.equal(both.ok, true)
  if (!both.ok) return
  assert.ok(Math.abs(both.ratio - 100 / 150) < 1e-9) // E9 ratio = output / base length: 100 → 150 BPM is shorter
  assert.equal(both.semitones, 2)
  assert.equal(both.needsStretch, true)
  assert.equal(
    samplePreviewNeedsStretch({ syncTempo: true, syncKey: false }, { bpm: 120 }, { bpm: 120, keyRoot: null }),
    false
  )
  const missing = planSyncedSamplePreview({ syncTempo: true, syncKey: true }, {}, { bpm: 120, keyRoot: null })
  assert.equal(missing.ok, false)
})

// --- 5. inactive tracks ---

test('inactive: readMusic round-trip + empty tracks + bulk empty selection + labels', () => {
  assert.equal(commandLabel({ op: 'setTrackInactive', id: 'a1', inactive: true }), 'Change track active state')
  const empty = emptyMusicSection(SR)
  assert.equal(withoutInactiveTracks(empty), empty)
  assert.deepEqual(bulkInactivePlan(empty, [], true), [])

  const s = audioSection({ inactive: true })
  const round = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(round.status, 'ok')
  if (round.status !== 'ok') return
  assert.equal(round.section.tracks[0]!.inactive, true)

  const absent = audioSection()
  assert.equal(readMusic(JSON.parse(JSON.stringify(absent))).status, 'ok')
  const bad = JSON.parse(JSON.stringify(absent))
  bad.tracks[0].inactive = 'yes'
  assert.notEqual(readMusic(bad).status, 'ok')

  assert.equal(applyMusicCommand(empty, { op: 'setTrackInactive', id: 'a1', inactive: true }).ok, false)
})

// --- 6. automation follow + write selection ---

test('automation follow: MIDI move is one undo batch; unknown clip / Labs off leave cmd unchanged', () => {
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  // 480 ticks = 1 beat = 0.5 s = SR/2 samples at 120 bpm
  const lengthTicks = 960
  const startSample = 0
  const midSample = Math.round(tempo.ticksToSamples(480))
  const s: MusicSection = {
    ...emptyMusicSection(SR),
    tracks: [{ id: 'm1', type: 'midi', name: 'MIDI', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: {
      formatVersion: 1,
      clips: [
        {
          id: 'mc1',
          trackId: 'm1',
          startTick: 0,
          lengthTicks,
          notes: [{ id: 'n1', tick: 0, duration: 120, pitch: 60, velocity: 100, channel: 0 }],
          events: []
        }
      ]
    },
    automation: [
      {
        id: 'volM',
        prop: 'volume',
        target: 'm1',
        anchor: 'absolute',
        points: [
          { pos: midSample, v: -6, e: { k: 'linear' } },
          { pos: SR * 10, v: 0, e: { k: 'linear' } }
        ]
      }
    ]
  }
  assert.ok(midSample > startSample && midSample < tempo.ticksToSamples(lengthTicks))

  const off = attachAutomationFollow(s, { op: 'moveMidiClip', id: 'mc1', startTick: 480 }, { enabled: false, tempo })
  assert.deepEqual(off, { op: 'moveMidiClip', id: 'mc1', startTick: 480 })

  const unknown = attachAutomationFollow(s, { op: 'moveMidiClip', id: 'nope', startTick: 480 }, { enabled: true, tempo, newCurveId: () => 'c-new' })
  assert.deepEqual(unknown, { op: 'moveMidiClip', id: 'nope', startTick: 480 })

  let curveN = 0
  const cmd = attachAutomationFollow(
    s,
    { op: 'moveMidiClip', id: 'mc1', startTick: 480 },
    { enabled: true, tempo, newCurveId: () => `c-${++curveN}` }
  )
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.equal(cmd.label, AUTOMATION_FOLLOW_UNDO_MIDI_MOVE)
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
})

test('automation follow Labs off: wrapAutomationFollow leaves moveClip unchanged', () => {
  stubLabsLocalStorage({ [AUTOMATION_FOLLOW_LABS_ID]: false })
  assert.equal(automationFollowActive(), false)
  const s = clipSection()
  const cmd = { op: 'moveClip' as const, id: 'c1', start: 200 }
  assert.deepEqual(wrapAutomationFollow(s, cmd), cmd)

  stubLabsLocalStorage({ [AUTOMATION_FOLLOW_LABS_ID]: true })
  // Pref defaults on when key absent
  assert.equal(automationFollowActive(), true)
})

test('automation write selection: empty section / no range → null; Labs off → inactive', () => {
  stubLabsLocalStorage({ [AUTOMATION_WRITE_SELECTION_LABS_ID]: false })
  assert.equal(writeAutomationSelectionActive(), false)
  stubLabsLocalStorage({ [AUTOMATION_WRITE_SELECTION_LABS_ID]: true })
  assert.equal(writeAutomationSelectionActive(), true)

  const empty = emptyMusicSection(SR)
  assert.equal(resolveWriteRange(empty, null), null)
  assert.equal(resolveWriteRange(empty, 'missing-clip'), null)
  // Zero-length / invalid ranges produce nothing
  assert.equal(planWriteCurrentValues(empty, 'a1', { startSample: 10, endSample: 10 }, { newCurveId: () => 'x' }), null)
})

// --- 7. edit history panel ---

test('history panel: fresh project seed only; jumpTo tip is stable; open flag not in session', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load(p, null)
  const h0 = store.getHistory()
  assert.deepEqual(h0.undo, [])
  assert.deepEqual(h0.redo, [])
  // Default photoDuration is 3 — change it so the edit records a patch
  store.edit('seed', (d) => void (d.render.photoDuration = 4))
  const tip = store.getHistory().undo.at(-1)!
  assert.ok(tip, 'edit must record a history step')
  assert.equal(store.jumpTo(tip.id), true)
  assert.equal(store.getState().undoLabel, 'seed')
  assert.equal(store.getHistory().redo.length, 0)

  setHistoryOpen(true)
  assert.equal(isHistoryOpen(), true)
  const session = {
    version: 3 as const,
    project: store.getState().project,
    filePath: store.getState().filePath,
    dirty: store.getState().dirty,
    savedAt: Date.now(),
    protection: store.getState().protection
  }
  const wire = JSON.parse(JSON.stringify(session))
  assert.equal('historyOpen' in wire, false)
  assert.equal('isHistoryOpen' in wire, false)
  setHistoryOpen(false)
})

// --- 8. keyboard shortcut files ---

test('shortcut files: export round-trip at MAX chars boundary accepted', () => {
  const state = stateFromFilePreset('default')
  const text = exportKeymapFile(state)
  const preview = previewKeymapFile(text)
  assert.equal(preview.ok, true)
  if (!preview.ok) return
  assert.equal(preview.state.activePresetId, state.activePresetId)

  const exact = 'x'.repeat(KEYMAP_FILE_MAX_CHARS)
  // Not valid JSON — still must not throw; refuse as garbage
  assert.equal(previewKeymapFile(exact).ok, false)
  // Valid file padded to exactly max (if under max) stays ok; oversized +1 refused
  assert.equal(previewKeymapFile(text + ' '.repeat(Math.max(0, KEYMAP_FILE_MAX_CHARS - text.length))).ok, true)
  assert.equal(previewKeymapFile(text + ' '.repeat(KEYMAP_FILE_MAX_CHARS - text.length + 1)).ok, false)
})

// --- 9. shuttle playback ---

test('shuttle: rate ceiling; K when stopped pauses; clear K-held restores ladder', () => {
  resetShuttleForTests()
  const atMax = { playing: true, dir: 1 as const, rate: 4 }
  assert.deepEqual(nextShuttle('l', atMax, false), { type: 'play', dir: 1, rate: SHUTTLE_RATES[SHUTTLE_RATES.length - 1] })
  assert.deepEqual(nextShuttle('k', { playing: false, dir: 1, rate: 1 }, false), { type: 'pause' })

  setShuttleKHeld(true)
  assert.deepEqual(nextShuttle('l', { playing: true, dir: 1, rate: 1 }), { type: 'step', frames: 1 })
  setShuttleKHeld(false)
  assert.deepEqual(nextShuttle('l', { playing: true, dir: 1, rate: 1 }), { type: 'play', dir: 1, rate: 2 })
  resetShuttleForTests()
})

// --- 10. offline clip processing ---

test('offline: empty history is valid + reset plan; setClipOffline on empty project refuses', () => {
  assert.equal(historyProblem([]), null)
  assert.equal(isOfflineNeutral([]), true)
  const s = clipSection()
  const plan = planOffline(s, 'c1', [])
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.plan.reset, true)

  const empty = emptyMusicSection(SR)
  assert.equal(planOffline(empty, 'c1', []).ok, false)
  assert.equal(
    applyMusicCommand(empty, {
      op: 'setClipOffline',
      id: 'c1',
      media: { kind: 'music', id: 'm' },
      sourceStart: 0,
      length: 1000,
      offline: null
    }).ok,
    false
  )

  // Disabled-only samplePencil history is neutral
  const disabledPencil = [
    {
      id: 'sp-off',
      enabled: false,
      op: buildSamplePencilOp([{ at: 0, channel: 0, values: [0] }])
    }
  ]
  assert.equal(historyProblem(disabledPencil), null)
  assert.equal(isOfflineNeutral(disabledPencil), true)
  const plan2 = planOffline(s, 'c1', disabledPencil)
  assert.equal(plan2.ok, true)
  if (!plan2.ok) return
  assert.equal(plan2.plan.reset, true)
})
