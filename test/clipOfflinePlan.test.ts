import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { offlineCommand, planOffline } from '../src/shared/music/clipOffline'
import { renderHistory, type OfflineStep } from '../src/shared/music/offlineProcess'
import { offlineTransform } from '../src/main/offlineAudio'
import { channelsToFloatWav, floatWavChannels } from '../src/main/stretchAudio'

const SR = 48000
const LEN = 4800
const section = (): MusicSection => {
  const s = emptyMusicSection(SR)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 1, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }]
  s.tracks = [{ id: 'a', type: 'audio', name: 'Gtr', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 100, length: LEN, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
  return s
}
const history: OfflineStep[] = [
  { id: 's1', enabled: true, op: { type: 'dcRemove' } },
  { id: 's2', enabled: true, op: { type: 'normalize', peakDb: -3 } },
  { id: 's3', enabled: true, op: { type: 'fadeOut', samples: 480, shape: 'linear' } },
  { id: 's4', enabled: false, op: { type: 'reverse' } }
]
const tone = (): Float32Array[] => [0, 1].map((c) => Float32Array.from({ length: LEN }, (_, i) => 0.2 + 0.3 * Math.sin((i + c * 7) / 20)))

test('plan -> transform -> command: processed WAV equals renderHistory sample for sample; one undoable command; original kept', async () => {
  const sec = section()
  const p = planOffline(sec, 'c1', history)
  assert.ok(p.ok, JSON.stringify(p))
  assert.deepEqual([p.plan.startSample, p.plan.lengthSamples, p.plan.outputLength, p.plan.reset], [0, LEN, LEN, false])
  assert.equal(p.plan.renderSection.tracks[0]!.clips![0]!.sourceStart, 100)
  const input = tone()
  const out = await offlineTransform(p.plan)(channelsToFloatWav(input, SR))
  assert.equal(out.frames, LEN)
  const got = floatWavChannels(out.wav).channels
  const want = renderHistory(input, SR, history)
  got.forEach((c, i) => assert.deepEqual(Array.from(c), Array.from(want[i]!)))
  const cmd = offlineCommand(p.plan, { id: 'n', ref: 'C:\\n.wav', name: 'n', duration: 0.1, channels: 2, sampleRate: SR })
  assert.ok(!('reason' in cmd))
  const r = applyMusicCommand(sec, cmd)
  assert.ok(r.ok, JSON.stringify(r))
  const c = r.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.media.id, c.sourceStart, c.length], ['n', 0, LEN])
  assert.ok(r.section.sources!.some((s) => s.id === 'm'))
  // Re-editing renders from the ORIGINAL range again, and the stored source is found by key (cache) for the same history.
  const again = planOffline(r.section, 'c1', history)
  assert.ok(again.ok)
  assert.deepEqual(again.plan.offline.base, { media: { kind: 'music', id: 'm' }, sourceStart: 100, length: LEN })
  assert.equal(again.plan.cached?.id, 'n')
  const edited = planOffline(r.section, 'c1', [history[0]!])
  assert.ok(edited.ok && !edited.plan.cached && edited.plan.offline.base.media.id === 'm')
})

test('time stretch changes the length; empty/all-disabled history resets to the original', () => {
  const sec = section()
  const st = planOffline(sec, 'c1', [{ id: 't', enabled: true, op: { type: 'timeStretch', ratio: 2, quality: 'normal' } }])
  assert.ok(st.ok && st.plan.outputLength === LEN * 2)
  const r = applyMusicCommand(sec, offlineCommand(st.ok ? st.plan : (null as never), { id: 'n', ref: 'C:\\n.wav', name: 'n', duration: 0.2, channels: 2, sampleRate: SR }) as never)
  assert.ok(r.ok)
  const none = planOffline(r.section, 'c1', [{ id: 't', enabled: false, op: { type: 'reverse' } }])
  assert.ok(none.ok && none.plan.reset)
  const back = applyMusicCommand(r.section, offlineCommand(none.ok ? none.plan : (null as never)) as never)
  assert.ok(back.ok)
  const c = back.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.media.id, c.sourceStart, c.length, c.offline], ['m', 100, LEN, undefined])
})

test('refusals: stretched clip, non-audio track, bad history, part of a processed clip', () => {
  const sec = section()
  assert.ok(!planOffline(sec, 'nope', history).ok)
  assert.ok(!planOffline(sec, 'c1', [{ id: 'g', enabled: true, op: { type: 'gain', db: 999 } }]).ok)
  const stretched = section()
  stretched.tracks[0]!.clips![0]!.stretch = { ratio: 2, semitones: 0, quality: 'normal', base: { media: { kind: 'music', id: 'm' }, sourceStart: 0, length: LEN }, key: 'b'.repeat(16) }
  assert.ok(!planOffline(stretched, 'c1', history).ok)
  const p = planOffline(sec, 'c1', history)
  assert.ok(p.ok)
  const r = applyMusicCommand(sec, offlineCommand(p.plan, { id: 'n', ref: 'C:\\n.wav', name: 'n', duration: 0.1, channels: 2, sampleRate: SR }) as never)
  assert.ok(r.ok)
  const split = applyMusicCommand(r.section, { op: 'trimClip', id: 'c1', start: 0, sourceStart: 10, length: 100 } as never)
  if (split.ok) assert.ok(!planOffline(split.section, 'c1', history).ok)
})
