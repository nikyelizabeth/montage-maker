import test from 'node:test'
import assert from 'node:assert/strict'
import { audioQuantizeRefusal } from '../src/renderer/src/components/music/AudioQuantizeDialog'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

function withClip(over: Record<string, unknown>, ref = 'library:abc'): MusicSection {
  let raw: unknown = emptyMusicSection(48000)
  const cmds = [
    { op: 'addTrack', id: 't', name: 'T' },
    { op: 'addClip', trackId: 't', source: { id: 'src', name: 'Song', ref, duration: 2, sampleRate: 48000, channels: 2 }, clip: { id: 'c', media: { kind: 'music', id: 'src' }, sourceStart: 0, length: 48000, start: 0 } }
  ]
  for (const c of cmds) {
    const r = applyMusicCommand(raw, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    raw = (r as { section: unknown }).section
  }
  const s = raw as MusicSection
  s.tracks[0].clips![0] = { ...s.tracks[0].clips![0], ...over }
  return s
}

test('audio quantize refusals are plain and distinct (no Library analysis source, missing clip, stretched clip)', () => {
  assert.equal(audioQuantizeRefusal(null, 'c'), 'That clip is no longer in the project.')
  const plain = withClip({})
  assert.match(audioQuantizeRefusal(plain, 'nope') ?? '', /no longer/)
  // No Library snapshot in this process: a plain clip is refused for lacking a findable Library song, never silently accepted.
  assert.match(audioQuantizeRefusal(plain, 'c') ?? '', /Library/)
  assert.match(audioQuantizeRefusal(withClip({ stretch: { ratio: 1 } }), 'c') ?? '', /stretch or processing/)
})
