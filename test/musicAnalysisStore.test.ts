import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  beatGrid, clearPrivate, correctionOf, createMusicStore, effectiveMusic, loadPrivateRecord, loadShared, musicKey, privateRecord, setCorrection, snapshotShared,
  storeDetection, storedCorrection, storedDetection, validateCorrection
} from '../src/shared/music/musicAnalysisStore'
import { analysisCacheKey, registerMusicAnalyserKeys, validateAnalysisData } from '../src/shared/music/analysis'
import { getAnalyser, queryAnalysisEntry } from '../src/shared/mediaIndex'
import type { MusicDetection } from '../src/shared/music/musicDetect'

/** NF-6 cp2: detection cache location, user corrections and persistence of the shared entries only. */
const SR = 48000
const LEN = 10 * SR
const det: MusicDetection = {
  sampleRate: SR,
  tempo: { bpm: 120, confidence: 0.8, beats: [0, 24000, 48000, 72000] },
  key: { tonic: 0, mode: 'major', confidence: 0.9 },
  chords: [
    { startSample: 0, endSample: 96000, root: 0, quality: 'maj', confidence: 0.9 },
    { startSample: 96000, endSample: 192000, root: 7, quality: '7', confidence: 0.8 },
    { startSample: 192000, endSample: LEN, root: null, quality: null, confidence: 0 }
  ]
}
const open = { contentHash: 'a'.repeat(64), protected: false, sampleRate: SR }
const prot = { contentHash: 'b'.repeat(64), protected: true, sampleRate: SR }

test('a detection is stored and read back; protected media only in the private maps', () => {
  const s = createMusicStore()
  storeDetection(s, open, det, LEN)
  storeDetection(s, prot, det, LEN)
  assert.equal(storedDetection(s, open)?.tempoBpm, 120)
  assert.equal(storedDetection(s, prot)?.key?.tonic, 0)
  assert.ok(s.caches.shared.has(musicKey(open)) && !s.caches.private.has(musicKey(open)))
  assert.ok(s.caches.private.has(musicKey(prot)) && !s.caches.shared.has(musicKey(prot)))
  // Another rate or analyser version is never read.
  assert.equal(storedDetection(s, { ...open, sampleRate: 44100 }), null)
  s.caches.shared.set(analysisCacheKey({ contentHash: 'c'.repeat(64), analyser: { id: 'key-chords-tempo', version: 2 }, hopSize: 1 }), validateAnalysisData({ sampleRate: SR, hopSize: 1, lengthSamples: 1 }))
  assert.equal(storedDetection(s, { ...open, contentHash: 'c'.repeat(64) }), null)
  assert.throws(() => storeDetection(s, { ...open, sampleRate: 44100 }, det, LEN), /sample rate/)
})

test('corrections overlay the detection and reset to it; the detection itself is never changed', () => {
  const s = createMusicStore()
  storeDetection(s, open, det, LEN)
  const data = storedDetection(s, open)!
  assert.deepEqual(effectiveMusic(data, null).corrected, { tempo: false, key: false, chords: false, beats: false, downbeats: false })
  setCorrection(s, open, { bpm: 60, firstBeatSample: 12000, key: { tonic: 9, mode: 'minor' }, chords: [{ startSample: 48000, endSample: 144000, root: 9, quality: 'min' }] })
  const e = effectiveMusic(data, storedCorrection(s, open))
  assert.equal(e.bpm, 60)
  assert.deepEqual(e.beats.slice(0, 3), [12000, 60000, 108000])
  assert.equal(e.beats.length, 10)
  assert.deepEqual(e.key, { tonic: 9, mode: 'minor', confidence: 1 })
  assert.deepEqual(e.chords.map((c) => [c.startSample, c.endSample, c.root, c.quality, c.corrected]), [
    [0, 48000, 0, 'maj', false], [48000, 144000, 9, 'min', true], [144000, 192000, 7, '7', false], [192000, LEN, null, null, false]
  ])
  assert.equal(storedDetection(s, open)!.tempoBpm, 120, 'detection unchanged')
  // "No key" is a correction too; reset removes everything.
  setCorrection(s, open, { key: null })
  assert.equal(effectiveMusic(data, storedCorrection(s, open)).key, null)
  setCorrection(s, open, null)
  assert.equal(storedCorrection(s, open), null)
  assert.equal(effectiveMusic(data, storedCorrection(s, open)).key?.tonic, 0)
})

test('invalid corrections are refused before anything is stored', () => {
  const s = createMusicStore()
  for (const bad of [{ bpm: 5 }, { bpm: Number.NaN }, { firstBeatSample: -1 }, { key: { tonic: 12, mode: 'major' } }, { key: { tonic: 1, mode: 'dorian' } },
    { chords: [{ startSample: 10, endSample: 5, root: 0, quality: 'maj' }] }, { chords: [{ startSample: 0, endSample: 5, root: 0, quality: 'sus4' }] },
    { chords: new Array(4097).fill({ startSample: 0, endSample: 1, root: null, quality: null }) }, 'x']) {
    assert.throws(() => setCorrection(s, open, bad as never))
  }
  assert.equal(s.corrections.shared.size, 0)
  assert.doesNotThrow(() => validateCorrection({ chords: [{ startSample: 0, endSample: 5, root: null, quality: null }] }))
})

test('snapshots hold the shared entries only and load back; invalid entries are dropped', () => {
  const s = createMusicStore()
  storeDetection(s, open, det, LEN)
  storeDetection(s, prot, det, LEN)
  setCorrection(s, open, { bpm: 90 })
  setCorrection(s, prot, { bpm: 100 })
  s.caches.shared.set('loop-key-v1-h1', validateAnalysisData({ sampleRate: SR, hopSize: 1 }))
  const snap = snapshotShared(s)
  const text = JSON.stringify(snap)
  assert.ok(!text.includes('b'.repeat(64)), 'no protected entry in the snapshot')
  assert.equal(snap.analyses.length, 1)
  assert.equal(snap.corrections.length, 1)
  const t = createMusicStore()
  assert.equal(loadShared(t, JSON.parse(text)), 2)
  assert.equal(storedDetection(t, open)?.tempoBpm, 120)
  assert.equal(storedCorrection(t, open)?.bpm, 90)
  const corrupt = JSON.parse(text)
  corrupt.analyses.push([musicKey({ contentHash: 'd'.repeat(64) }), { sampleRate: 1, hopSize: 1 }])
  corrupt.corrections.push([musicKey({ contentHash: 'e'.repeat(64) }), { bpm: 9999 }], ['../evil', { bpm: 90 }])
  const u = createMusicStore()
  assert.equal(loadShared(u, corrupt), 2)
  assert.equal(loadShared(u, { version: 2 }), 0)
  assert.equal(loadShared(u, null), 0)
})

test('lock clears protected entries and keeps shared ones', () => {
  const s = createMusicStore()
  storeDetection(s, open, det, LEN)
  storeDetection(s, prot, det, LEN)
  setCorrection(s, prot, { bpm: 100 })
  clearPrivate(s)
  assert.equal(storedDetection(s, prot), null)
  assert.equal(storedCorrection(s, prot), null)
  assert.ok(storedDetection(s, open))
})

test('beat grid passes through the anchor and stays inside the audio', () => {
  assert.deepEqual(beatGrid(120, 30000, SR, 100000), [6000, 30000, 54000, 78000])
  assert.deepEqual(beatGrid(120, 0, SR, 0), [])
})

test('R14-beats: onsets/downbeats stored with the detection; beat and bar corrections overlay, reset, seal and clear', () => {
  const structured: MusicDetection = { ...det, structure: { onsets: [100, 24100, 48100], beatsPerBar: 2, downbeats: [0, 48000], downbeatConfidence: 0.4 } }
  const s = createMusicStore()
  storeDetection(s, open, structured, LEN)
  const data = storedDetection(s, open)!
  assert.deepEqual(data.onsets, [100, 24100, 48100])
  assert.deepEqual(data.downbeats, [0, 48000])
  const base = effectiveMusic(data, null)
  assert.deepEqual(base.downbeats, [0, 48000])
  assert.equal(base.beatsPerBar, 2)
  assert.equal(base.corrected.beats, false)
  // Hand-edited beats + a marked bar start.
  setCorrection(s, open, { beats: [0, 24500, 48000, 72000], downbeatSample: 24500, beatsPerBar: 2 })
  const e = effectiveMusic(data, storedCorrection(s, open))
  assert.deepEqual(e.beats, [0, 24500, 48000, 72000])
  assert.deepEqual(e.downbeats, [24500, 72000])
  assert.ok(e.corrected.beats && e.corrected.downbeats)
  assert.deepEqual(effectiveMusic(data, correctionOf(e)).beats, e.beats)
  assert.deepEqual(data.beats, det.tempo!.beats, 'the detection is never changed')
  // Invalid corrections are refused.
  assert.throws(() => validateCorrection({ beats: [5, 5] }), /increasing/)
  assert.throws(() => validateCorrection({ beatsPerBar: 40 }), /1\.\.16/)
  // Protected: sealed record round-trips and is gone after clearPrivate (lock).
  storeDetection(s, prot, structured, LEN)
  setCorrection(s, prot, { beats: [0, 24500], downbeatSample: 0 })
  const rec = privateRecord(s, prot)!
  assert.ok(!JSON.stringify(snapshotShared(s)).includes(prot.contentHash), 'never in the shared snapshot')
  clearPrivate(s)
  assert.equal(storedCorrection(s, prot), null)
  assert.ok(loadPrivateRecord(s, prot, JSON.parse(JSON.stringify(rec))))
  assert.deepEqual(storedCorrection(s, prot)?.beats, [0, 24500])
  assert.deepEqual(storedDetection(s, prot)?.onsets, [100, 24100, 48100])
})

test('music analysers register on the shared analysis-cache; query respects protected bucket', () => {
  registerMusicAnalyserKeys()
  assert.equal(getAnalyser('key-chords-tempo')?.status, 'active')
  assert.equal(getAnalyser('loop')?.sink, 'analysis-caches')
  const s = createMusicStore()
  storeDetection(s, open, det, LEN)
  storeDetection(s, prot, det, LEN)
  const analyser = { id: 'key-chords-tempo', version: 1 }
  assert.ok(queryAnalysisEntry(s.caches, { contentIdentity: open.contentHash, analyser, protected: false, hopSize: 1 }))
  assert.ok(queryAnalysisEntry(s.caches, { contentIdentity: prot.contentHash, analyser, protected: true, hopSize: 1 }))
  assert.equal(queryAnalysisEntry(s.caches, { contentIdentity: prot.contentHash, analyser, protected: false, hopSize: 1 }), null)
})
