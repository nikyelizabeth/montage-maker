import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  armSafeReasonLabel,
  canArmRecordSafe,
  findSignalTrigger,
  peakLinear,
  recordOnSignalProblem,
  sanitizeRecordOnSignal,
  thresholdDbToLinear,
  waitingForSignal
} from '../src/shared/music/recordSafe'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'

function baseSection(): MusicSection {
  return {
    version: 1,
    sampleRate: 48000,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [
      { id: 'a1', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    ],
    master: { gainDb: 0 },
    markers: []
  }
}

test('canArmRecordSafe refuses when record-safe is on', () => {
  assert.deepEqual(canArmRecordSafe({ hasInput: true, deviceOpen: true, recordSafe: true }), {
    ok: false,
    reason: 'record-safe'
  })
  assert.equal(canArmRecordSafe({ hasInput: true, deviceOpen: true, recordSafe: false }).ok, true)
  assert.equal(armSafeReasonLabel('record-safe')?.includes('Record-safe'), true)
})

test('sanitize and validate record-on-signal settings', () => {
  const s = sanitizeRecordOnSignal({ enabled: true, thresholdDb: -12.4, preRollSamples: 1000 })
  assert.equal(s.enabled, true)
  assert.equal(s.thresholdDb, -12.4)
  assert.equal(s.preRollSamples, 1000)
  assert.equal(recordOnSignalProblem(s), null)
  assert.match(recordOnSignalProblem({ enabled: true, thresholdDb: 5, preRollSamples: 0 }) ?? '', /threshold/)
  assert.match(recordOnSignalProblem({ enabled: 'yes', thresholdDb: -20, preRollSamples: 0 }) ?? '', /enabled/)
})

test('findSignalTrigger keeps pre-roll before the attack', () => {
  const samples = new Float32Array(20)
  samples[10] = 0.5
  const thr = 20 * Math.log10(0.25)
  const r = findSignalTrigger(samples, thr, 4)
  assert.ok(r)
  assert.equal(r!.triggerAt, 10)
  assert.equal(r!.keepFrom, 6)
  assert.equal(findSignalTrigger(samples, 0, 4), null) // 0 dBFS never reached
})

test('thresholdDbToLinear and peakLinear are finite', () => {
  assert.ok(Math.abs(thresholdDbToLinear(-6) - Math.pow(10, -6 / 20)) < 1e-10)
  assert.equal(peakLinear([-0.2, 0.4, -0.1]), 0.4)
})

test('waitingForSignal is only when armed and enabled', () => {
  assert.equal(waitingForSignal({ enabled: true, thresholdDb: -24, preRollSamples: 100 }, true), true)
  assert.equal(waitingForSignal({ enabled: true, thresholdDb: -24, preRollSamples: 100 }, false), false)
  assert.equal(waitingForSignal(null, true), false)
})

test('setRecordSafe and setRecordOnSignal are one undo each and validate', () => {
  let s = baseSection()
  const a = applyMusicCommand(s, { op: 'setRecordSafe', id: 'a1', safe: true })
  assert.equal(a.ok, true)
  if (!a.ok) return
  s = a.section
  assert.equal(s.tracks[0]!.recordSafe, true)
  const read = readMusic(s)
  assert.equal(read.status, 'ok')

  const b = applyMusicCommand(s, {
    op: 'setRecordOnSignal',
    id: 'a1',
    settings: { enabled: true, thresholdDb: -18, preRollSamples: 2400 }
  })
  assert.equal(b.ok, true)
  if (!b.ok) return
  assert.deepEqual(b.section.tracks[0]!.recordOnSignal, {
    enabled: true,
    thresholdDb: -18,
    preRollSamples: 2400
  })

  const c = applyMusicCommand(b.section, { op: 'setRecordSafe', id: 'a1', safe: false })
  assert.equal(c.ok, true)
  if (!c.ok) return
  assert.equal(c.section.tracks[0]!.recordSafe, undefined)

  const d = applyMusicCommand(c.section, { op: 'setRecordOnSignal', id: 'a1', settings: null })
  assert.equal(d.ok, true)
  if (!d.ok) return
  assert.equal(d.section.tracks[0]!.recordOnSignal, undefined)

  const bad = applyMusicCommand(s, {
    op: 'setRecordOnSignal',
    id: 'a1',
    settings: { enabled: true, thresholdDb: 99, preRollSamples: 0 }
  })
  assert.equal(bad.ok, false)
})
