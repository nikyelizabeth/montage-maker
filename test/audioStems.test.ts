import assert from 'node:assert/strict'
import test from 'node:test'
import { planStems, stemSection } from '../src/shared/audioRender'
import { emptyMusicSection } from '../src/shared/music/model'
import { buildInstrumentScore } from '../src/shared/music/instrumentScore'

const mt = (id: string): never => ({ id, type: 'instrument', name: id, gainDb: 0, pan: 0, mute: false, solo: false }) as never
const clip = (trackId: string, pitch: number): never =>
  ({ id: `c-${trackId}`, trackId, startTick: 0, lengthTicks: 1920, events: [], notes: [{ id: `n-${trackId}`, tick: 0, duration: 480, channel: 0, pitch, velocity: 100 }] }) as never

// DAW-D17c checkpoint 4: a MIDI-only track's stem renders only that instrument.
test('MIDI stems: each stem scores only its own instrument track', () => {
  const s = emptyMusicSection(48000)
  s.tracks = [mt('k'), mt('b')]
  s.midi = { formatVersion: 1, clips: [clip('k', 60), clip('b', 36)] } as never
  const plan = planStems(s, 'Song', 'wav')
  assert.deepEqual(plan.map((p) => p.trackIds), [['k'], ['b']])
  for (const p of plan) {
    const built = buildInstrumentScore(stemSection(s, p.trackIds), 0, 48000)
    assert.equal(built.ok, true)
    if (!built.ok) continue
    assert.deepEqual(built.value.tracks.map((t) => t.id), p.trackIds)
    const pitches = built.value.score.filter((e) => e.kind === 'noteOn').map((e) => e.number)
    assert.deepEqual(pitches, [p.trackIds[0] === 'k' ? 60 : 36])
  }
  // the unsoloed project plays both
  const all = buildInstrumentScore(s, 0, 48000)
  assert.equal(all.ok && all.value.tracks.length, 2)
})
