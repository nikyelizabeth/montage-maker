import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoMusicSection, DEMO_BARS } from '../src/shared/music/demoProject'
import { readMusic } from '../src/shared/music/model'
import { builtinPreset } from '../src/shared/music/instrumentPresets'
import { TICKS_PER_QUARTER } from '../src/shared/music/timebase'

test('PQ-7 demo music section passes the project model checks and is deterministic', () => {
  const a = demoMusicSection()
  const r = readMusic(a)
  assert.equal(r.status, 'ok')
  assert.deepEqual(a, demoMusicSection())
})

test('PQ-7 demo uses two instrument tracks with built-in presets and one MIDI clip each', () => {
  const s = demoMusicSection()
  assert.deepEqual(s.tracks.map((t) => [t.type, t.instrument?.preset]), [['instrument', 'builtin.keys'], ['instrument', 'builtin.bass']])
  for (const t of s.tracks) assert.ok(builtinPreset(t.instrument!.preset), `preset ${t.instrument!.preset} is built in`)
  const clips = s.midi!.clips
  assert.deepEqual(clips.map((c) => c.trackId), ['demo-keys', 'demo-bass'])
  for (const c of clips) assert.equal(c.lengthTicks, DEMO_BARS * TICKS_PER_QUARTER * 4)
})

test('PQ-7 demo notes stay inside their clip and sound in the usual MIDI range', () => {
  for (const c of demoMusicSection().midi!.clips) {
    assert.ok(c.notes.length > 0)
    for (const n of c.notes) {
      assert.ok(n.tick >= 0 && n.tick + n.duration <= c.lengthTicks, `note ${n.id} inside clip`)
      assert.ok(n.pitch >= 24 && n.pitch <= 96, `pitch ${n.pitch} in range`)
    }
  }
})
