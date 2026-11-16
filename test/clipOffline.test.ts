import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { clipOfflineProblem, isOfflineNeutral, offlineKey, offlineOutputLength, type ClipOffline } from '../src/shared/music/clipOfflineCore'
import type { OfflineStep } from '../src/shared/music/offlineProcess'

const SR = 48000
const clip = (id: string, extra: object = {}) => ({ id, media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length: 1000, start: 100, anchor: 'absolute' as const, gainDb: 3, fadeIn: 10, fadeOut: 20, ...extra })
const section = (extra: object = {}): MusicSection => {
  const s = emptyMusicSection(SR)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }]
  s.tracks = [{ id: 'a', type: 'audio', name: 'Guitar', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1', extra)] }]
  return s
}
const base = { media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length: 1000 }
const steps: OfflineStep[] = [
  { id: 's1', enabled: true, op: { type: 'normalize', peakDb: -1 } },
  { id: 's2', enabled: true, op: { type: 'timeStretch', ratio: 2, quality: 'normal' } }
]
const made = (h: OfflineStep[] = steps): ClipOffline => ({ base, history: h, key: offlineKey({ id: 'm', contentHash: 'a'.repeat(64) }, base, SR, h) })
const newSource = (id: string) => ({ id, ref: `C:\\${id}.wav`, name: id, duration: 0.1, channels: 2, sampleRate: SR })

test('setClipOffline: one command, clip points at the derived audio, start/gain kept, fades scaled, original source stays, input untouched', () => {
  const s = section()
  const before = JSON.stringify(s)
  const off = made()
  const r = applyMusicCommand(s, { op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'n' }, sourceStart: 0, length: offlineOutputLength(1000, steps), offline: off, source: newSource('n') })
  assert.ok(r.ok, JSON.stringify(r))
  const c = r.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.id, c.start, c.length, c.media.id, c.gainDb, c.fadeIn, c.fadeOut], ['c1', 100, 2000, 'n', 3, 20, 40])
  assert.deepEqual(c.offline, off)
  assert.ok(r.section.sources!.some((x) => x.id === 'm'))
  assert.equal(JSON.stringify(s), before)
  assert.equal(readMusic(r.section).status, 'ok')
  const back = applyMusicCommand(r.section, { op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, offline: null })
  assert.ok(back.ok)
  assert.equal(back.section.tracks[0]!.clips![0]!.offline, undefined)
})

test('key: disabled steps do not change it; any enabled change does; neutral history detected', () => {
  const k = made().key
  const off = steps.map((s) => (s.id === 's1' ? { ...s, enabled: false } : s))
  const withDisabledExtra: OfflineStep[] = [...steps, { id: 's3', enabled: false, op: { type: 'reverse' } }]
  assert.equal(made(withDisabledExtra).key, k)
  assert.notEqual(made(off).key, k)
  assert.notEqual(made([{ id: 's1', enabled: true, op: { type: 'normalize', peakDb: -2 } }, steps[1]!]).key, k)
  assert.equal(isOfflineNeutral([]), true)
  assert.equal(isOfflineNeutral([{ id: 'x', enabled: false, op: { type: 'reverse' } }]), true)
  assert.equal(isOfflineNeutral(steps), false)
})

test('refusals: stretched clip, bad history, unknown source, bad key; a hostile stored offline key is refused by validation', () => {
  const stretched = section({ stretch: { ratio: 2, semitones: 0, quality: 'normal', base, key: 'b'.repeat(16) } })
  const r1 = applyMusicCommand(stretched, { op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, offline: made() })
  assert.ok(!r1.ok)
  const s = section()
  const bad = { ...made(), history: [{ id: 's1', enabled: true, op: { type: 'gain', db: 999 } }] }
  assert.ok(!applyMusicCommand(s, { op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, offline: bad as never }).ok)
  assert.ok(!applyMusicCommand(s, { op: 'setClipOffline', id: 'c1', media: { kind: 'music', id: 'zz' }, sourceStart: 0, length: 1000, offline: made() }).ok)
  assert.ok(!applyMusicCommand(s, { op: 'setClipOffline', id: 'nope', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, offline: made() }).ok)
  assert.match(clipOfflineProblem({ ...made(), key: 'xyz' })!, /key/)
  assert.match(clipOfflineProblem({ ...made(), base: { ...base, length: 0 } })!, /range/)
  assert.equal(clipOfflineProblem(made()), null)
  assert.notEqual(readMusic(section({ offline: { ...made(), key: 'xyz' } })).status, 'ok')
  assert.notEqual(readMusic(section({ offline: made(), stretch: { ratio: 2, semitones: 0, quality: 'normal', base, key: 'b'.repeat(16) } })).status, 'ok')
})

test('older projects without an offline key stay valid', () => {
  assert.equal(readMusic(section()).status, 'ok')
})
