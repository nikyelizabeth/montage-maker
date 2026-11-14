import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import {
  addMemoryLocationCommand,
  filterLocations,
  nextMemoryName,
  recallLocationSample,
} from '../src/shared/music/memoryLocations'

function run(raw: unknown, ...cmds: Parameters<typeof applyMusicCommand>[1][]): MusicSection {
  let cur = raw
  for (const cmd of cmds) {
    const r = applyMusicCommand(cur, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    cur = r.section
  }
  return cur as MusicSection
}

test('filter, next name and recall helpers', () => {
  const markers = [
    { id: 'm1', sample: 100, name: 'Verse', kind: 'marker' as const },
    { id: 'mem1', sample: 50, name: 'Memory 1', kind: 'memory' as const },
    { id: 'm2', sample: 200, name: 'Chorus' },
  ]
  assert.deepEqual(filterLocations(markers, 'memory').map((m) => m.id), ['mem1'])
  assert.deepEqual(filterLocations(markers, 'marker').map((m) => m.id), ['m1', 'm2'])
  assert.deepEqual(filterLocations(markers, 'all').map((m) => m.id), ['mem1', 'm1', 'm2'])
  assert.equal(nextMemoryName(markers), 'Memory 2')
  assert.equal(recallLocationSample(markers, 'mem1'), 50)
  assert.equal(recallLocationSample(markers, 'nope'), null)
})

test('add / rename / remove memory location commands (one undo label each)', () => {
  let s = emptyMusicSection()
  const add = addMemoryLocationCommand('mem-a', 48000, 'Memory 1')
  s = run(s, add)
  assert.equal(s.markers.length, 1)
  assert.equal(s.markers[0]!.kind, 'memory')
  assert.equal(s.markers[0]!.sample, 48000)
  s = run(s, { op: 'renameMarker', id: 'mem-a', name: 'Chorus start' })
  assert.equal(s.markers[0]!.name, 'Chorus start')
  s = run(s, { op: 'removeMarker', id: 'mem-a' })
  assert.equal(s.markers.length, 0)
  assert.equal(applyMusicCommand(emptyMusicSection(), { op: 'renameMarker', id: 'x', name: 'Nope' }).ok, false)
  assert.equal(applyMusicCommand(emptyMusicSection(), { op: 'removeMarker', id: 'x' }).ok, false)
})
