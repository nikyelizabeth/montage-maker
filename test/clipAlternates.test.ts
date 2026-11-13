import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addAlternate, alternateCount, cleanAlternates, cycleAlternate, cycleMusicAlternate, pickFinal, removeAlternate, selectAlternate, MAX_ALTERNATES, type WithAlternates } from '../src/shared/montage/alternates'
import { deriveRequires, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { musicClips } from '../src/shared/montage/audio'
import { DEFAULT_RENDER_SETTINGS, type AudioTrack } from '../src/shared/types'
import { commandById } from '../src/shared/commands'
import * as store from '../src/renderer/src/store/project'
import { cycleSelectedMusicAlternate } from '../src/renderer/src/store/clipEdits'
import { selectMusic } from '../src/renderer/src/store/music'

const clip = (): WithAlternates => ({ sourceId: 'a', in: 2, title: 'A' })

test('add stacks behind the active choice and counts it', () => {
  const c = clip()
  assert.equal(alternateCount(c), 0)
  assert.ok(addAlternate(c, { sourceId: 'b', kind: 'take' }))
  assert.ok(addAlternate(c, { sourceId: 'c', in: 5 }))
  assert.equal(alternateCount(c), 3)
  assert.equal(c.sourceId, 'a')
})

test('cycle forward and back rotates the ring and loses nothing', () => {
  const c = clip()
  addAlternate(c, { sourceId: 'b' })
  addAlternate(c, { sourceId: 'c', in: 5 })
  assert.ok(cycleAlternate(c, 1))
  assert.equal(c.sourceId, 'b')
  assert.equal(c.in, undefined)
  assert.ok(cycleAlternate(c, 1))
  assert.deepEqual([c.sourceId, c.in], ['c', 5])
  assert.ok(cycleAlternate(c, 1))
  assert.deepEqual([c.sourceId, c.in, c.title], ['a', 2, 'A'])
  assert.ok(cycleAlternate(c, -1))
  assert.equal(c.sourceId, 'c')
  assert.equal(new Set([c.sourceId, ...(c.alts ?? []).map((a) => a.sourceId)]).size, 3)
})

test('select, remove, pick-final', () => {
  const c = clip()
  const b = addAlternate(c, { sourceId: 'b' }) as string
  const d = addAlternate(c, { sourceId: 'd' }) as string
  assert.ok(selectAlternate(c, d))
  assert.equal(c.sourceId, 'd')
  assert.equal(selectAlternate(c, 'nope'), false)
  assert.ok(removeAlternate(c, b))
  assert.equal(alternateCount(c), 2)
  assert.equal(pickFinal(c), 1)
  assert.equal(c.alts, undefined)
  assert.equal(c.sourceId, 'd')
  assert.equal(cycleAlternate(c), false)
})

test('limit and cleanup of missing media', () => {
  const c = clip()
  for (let i = 0; i < MAX_ALTERNATES; i++) assert.ok(addAlternate(c, { sourceId: `m${i}` }))
  assert.equal(addAlternate(c, { sourceId: 'x' }), null)
  assert.equal(addAlternate({ sourceId: 'a' }, { sourceId: null }), null)
  cleanAlternates(c, (id) => id === 'm1')
  assert.deepEqual(c.alts?.map((a) => a.sourceId), ['m1'])
})

test('a project using alternates requires the feature; older files stay free', () => {
  assert.ok(KNOWN_FEATURES.includes('alternates'))
  const arr = (alts?: object[]) => ({ scenes: [{ panels: [{ clips: [{ sourceId: 'a', ...(alts ? { alts } : {}) }] }] }] }) as never
  assert.deepEqual(deriveRequires({ arrangement: arr() }), [])
  assert.deepEqual(deriveRequires({ arrangement: arr([{ id: 'alt1', sourceId: 'b' }]) }), ['alternates'])
})

test('timeline.musicAltNext cycles the selected piece as one undo step, without re-adding the stacked take', () => {
  const p = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  const track = (id: string) => ({ id, path: `C:/${id}.wav`, name: `${id}.wav`, duration: 8 }) as AudioTrack
  p.audio = [track('take1'), track('take2')]
  p.arrangement.music = [{ id: 'm0', sourceId: 'take1', in: 0, duration: 8, alts: [{ id: 'alt1', sourceId: 'take2', in: 3, kind: 'take' }] }] as never
  store.load(p, null)
  selectMusic(null)
  assert.equal(cycleSelectedMusicAlternate(1), false)
  selectMusic('m0')
  assert.ok(cycleSelectedMusicAlternate(1))
  const music = () => musicClips(store.getState().project!, store.getState().project!.arrangement)
  assert.equal(music().length, 1)
  assert.deepEqual([music()[0].sourceId, music()[0].in], ['take2', 3])
  assert.equal(store.getState().undoLabel, 'Cycle music alternate')
  store.undo()
  assert.deepEqual([music()[0].sourceId, music()[0].in], ['take1', 0])
  assert.ok(commandById('timeline.musicAltNext'))
  selectMusic(null)
})

test('music pieces cycle takes, keep a numeric in, and require alternates', () => {
  const m = { id: 'm1', sourceId: 'take1', in: 0, duration: 8 } as WithAlternates & { in: number }
  addAlternate(m, { sourceId: 'take2', in: 3, kind: 'take' })
  assert.ok(cycleMusicAlternate(m))
  assert.deepEqual([m.sourceId, m.in], ['take2', 3])
  assert.ok(cycleMusicAlternate(m))
  assert.deepEqual([m.sourceId, m.in], ['take1', 0])
  assert.ok(deriveRequires({ arrangement: { scenes: [], music: [m] } as never }).includes('alternates'))
})
