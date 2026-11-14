/**
 * PARITY-DAW-track-punch: registry commands exist; setPunch gates recording window via musicRecord.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { readFileSync } from 'node:fs'

test('registry lists Add audio/instrument, Delete track, punch commands', () => {
  for (const id of [
    'music.addAudioTrack',
    'music.addInstrumentTrack',
    'music.removeTrack',
    'music.punchIn',
    'music.punchOut',
    'music.punchToggle'
  ]) {
    const d = commandById(id)
    assert.ok(d, id)
    assert.equal(d!.scope, 'music')
  }
  assert.ok(COMMANDS.some((c) => c.id === 'music.addAudioTrack'))
})

test('setPunch enabled range is kept on the section', () => {
  let s = emptyMusicSection()
  const r = applyMusicCommand(s, { op: 'setPunch', range: { start: 1000, end: 5000, enabled: true } })
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.deepEqual(r.section.punch, { start: 1000, end: 5000, enabled: true })
})

test('empty arrangement primaries and punch UI are wired in sources', () => {
  const addBtn = readFileSync('src/renderer/src/components/music/AddTrackButton.tsx', 'utf8')
  assert.match(addBtn, /arr-add-audio-track/)
  assert.match(addBtn, /music\.addAudioTrack/)
  const transport = readFileSync('src/renderer/src/components/music/TransportBar.tsx', 'utf8')
  assert.match(transport, /punch-toggle/)
  assert.match(transport, /music\.punchToggle/)
  assert.match(transport, /transport-punch/)
  const arr = readFileSync('src/renderer/src/components/music/Arrangement.tsx', 'utf8')
  assert.match(arr, /arr-punch/)
  assert.match(arr, /Delete track/)
  const mixer = readFileSync('src/renderer/src/components/music/Mixer.tsx', 'utf8')
  assert.match(mixer, /pop-out cannot reach the recorder/)
})
