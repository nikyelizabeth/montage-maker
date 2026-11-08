import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicClip, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { checkEnvelope, envelopeGainAt, envelopeToGraph, readEnvelope, sliceEnvelope } from '../src/shared/music/clipEnvelope'
import { buildGraphDescription, serializeGraph, validateGraphDescription } from '../src/shared/audioGraph'

// MX-3: clip gain envelope, model/ops/graph side. The native mixer side is in test/native/audioClipNative.test.ts.
const clip = (id: string, over: Partial<MusicClip> = {}): MusicClip => ({
  id, media: { kind: 'project', id: 'a1' }, sourceStart: 0, length: 48000, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0, ...over
})
const section = (clips: MusicClip[]): MusicSection =>
  ({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips }] }) as unknown as MusicSection
const clipsOf = (s: MusicSection): MusicClip[] => s.tracks[0]!.clips ?? []
const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const ramp = [{ at: 0, db: -96 }, { at: 48000, db: 0 }]

test('envelope rule: linear in linear gain, holds before the first and after the last point', () => {
  const pts = [{ at: 1000, db: 0 }, { at: 3000, db: -96 }]
  assert.equal(envelopeGainAt(pts, 0), 1)
  assert.equal(envelopeGainAt(pts, 1000), 1)
  assert.ok(Math.abs(envelopeGainAt(pts, 2000) - 0.5) < 1e-4)
  assert.ok(envelopeGainAt(pts, 5000) < 1e-4)
  assert.equal(envelopeGainAt([{ at: 10, db: 6 }, { at: 10, db: -6 }], 10), Math.pow(10, 6 / 20) /* a step: the earlier value at the point */ )
})

test('setClipEnvelope sets, removes, validates, and is one undo name', () => {
  const s0 = section([clip('c1')])
  const s1 = apply(s0, { op: 'setClipEnvelope', id: 'c1', points: ramp })
  assert.deepEqual(clipsOf(s1)[0]!.gainEnv, ramp)
  assert.equal(clipsOf(s0)[0]!.gainEnv, undefined, 'the old section is not mutated')
  const s2 = apply(s1, { op: 'setClipEnvelope', id: 'c1', points: null })
  assert.equal('gainEnv' in clipsOf(s2)[0]!, false)
  for (const bad of [[], [{ at: 5, db: 0 }, { at: 1, db: 0 }], [{ at: 48001, db: 0 }], [{ at: 0, db: 13 }], [{ at: 0, db: -97 }], [{ at: 0.5, db: 0 }], [{ at: 0, db: NaN }]]) {
    assert.equal(applyMusicCommand(s0, { op: 'setClipEnvelope', id: 'c1', points: bad as never }).ok, false)
  }
  assert.equal(checkEnvelope(Array.from({ length: 65 }, (_, i) => ({ at: i, db: 0 })), 48000) !== null, true)
  assert.equal(applyMusicCommand(s0, { op: 'setClipEnvelope', id: 'nope', points: ramp }).ok, false)
})

test('split cuts the envelope at the same level on both sides; trim re-bases it', () => {
  const s = apply(section([clip('c1', { length: 40000, gainEnv: [{ at: 0, db: 0 }, { at: 40000, db: -96 }] })]), { op: 'splitClip', id: 'c1', at: 20000, newId: 'c2' })
  const [l, r] = clipsOf(s)
  const whole = [{ at: 0, db: 0 }, { at: 40000, db: -96 }]
  for (const k of [0, 5000, 19999]) assert.ok(Math.abs(envelopeGainAt(l!.gainEnv!, k) - envelopeGainAt(whole, k)) < 1e-3)
  for (const k of [0, 5000, 19999]) assert.ok(Math.abs(envelopeGainAt(r!.gainEnv!, k) - envelopeGainAt(whole, k + 20000)) < 1e-3)
  assert.equal(checkEnvelope(l!.gainEnv, l!.length), null)
  assert.equal(checkEnvelope(r!.gainEnv, r!.length), null)
  const t = apply(section([clip('c1', { start: 0, length: 40000, gainEnv: whole })]), { op: 'trimClip', id: 'c1', sourceStart: 10000, start: 10000, length: 20000 })
  const tc = clipsOf(t)[0]!
  assert.equal(checkEnvelope(tc.gainEnv, 20000), null)
  assert.ok(Math.abs(envelopeGainAt(tc.gainEnv!, 0) - envelopeGainAt(whole, 10000)) < 1e-3)
  assert.equal(sliceEnvelope(undefined, 0, 10), undefined)
})

test('no envelope = the graph is byte-identical to before; an envelope reaches the graph and serialises', () => {
  const base = { sampleRate: 48000, tracks: [{ id: 't1', clips: [{ id: 'c1', startSample: 0, lengthSamples: 48000, source: { kind: 'audio' as const, handle: 1 } }] }] }
  const plain = buildGraphDescription(base)
  assert.equal(plain.ok, true)
  assert.equal(serializeGraph((plain as unknown as { value: never }).value).includes('env'), false)
  const withEnv = buildGraphDescription({ ...base, tracks: [{ id: 't1', clips: [{ ...base.tracks[0]!.clips[0]!, source: { kind: 'audio' as const, handle: 1, env: envelopeToGraph(ramp) } }] }] })
  assert.equal(withEnv.ok, true, withEnv.ok ? '' : withEnv.error)
  assert.match(serializeGraph((withEnv as unknown as { value: never }).value), /"env":\[\[0,0\.000016\],\[48000,1\]\]/)
  for (const env of [[], [[5, 1], [1, 1]], [[48001, 1]], [[0, 5]], [[0]]]) {
    const c = { id: 'c1', start: 0, length: 48000, source: { kind: 'audio', handle: 1, env } }
    assert.equal(validateGraphDescription({ tracks: [{ id: 't1', clips: [c] }] }).ok, false, JSON.stringify(env))
  }
  const sine = { id: 'c1', start: 0, length: 48000, source: { kind: 'sine', env: [[0, 1]] } }
  assert.equal(validateGraphDescription({ tracks: [{ id: 't1', clips: [sine] }] }).ok, false, 'env only on audio sources')
})

test('a hand-edited bad envelope is ignored when reading and survives a reopen untouched; unknown fields stay', () => {
  assert.equal(readEnvelope([{ at: 9, db: 0 }, { at: 1, db: 0 }], 100), undefined)
  assert.equal(readEnvelope('x', 100), undefined)
  const s = section([clip('c1', { gainEnv: [{ at: 9, db: 0 }, { at: 1, db: 0 }], future: 7 })])
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  const c = clipsOf((back as { section: MusicSection }).section)[0]!
  assert.deepEqual(c.gainEnv, [{ at: 9, db: 0 }, { at: 1, db: 0 }])
  assert.equal(c.future, 7)
  const t = apply(s, { op: 'trimClip', id: 'c1', sourceStart: 0, start: 0, length: 100 })
  assert.deepEqual(clipsOf(t)[0]!.gainEnv, [{ at: 9, db: 0 }, { at: 1, db: 0 }], 'a trim does not drop data it cannot read')
})
