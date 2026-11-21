import test from 'node:test'
import assert from 'node:assert/strict'
import { addScene, addSource, removeScene, renameScene, setSceneLayout, setSourceAudio, toggleSceneSource } from '../src/shared/live/sceneEdit'
import { validateLiveSceneSet, type LiveSceneSet } from '../src/shared/live/scene'

const empty = (): LiveSceneSet => ({ sources: [], scenes: [] })

test('add sources: ids unique, camera and total limits refuse with a reason', () => {
  let s = empty()
  for (let i = 0; i < 2; i++) s = addSource(s, 'camera', `Cam ${i}`).set
  const third = addSource(s, 'camera', 'Cam 3')
  assert.match(third.error ?? '', /cameras/)
  assert.equal(third.set, s)
  for (let i = 0; i < 6; i++) s = addSource(s, 'text', `T${i}`).set
  assert.equal(s.sources.length, 8)
  assert.match(addSource(s, 'image', 'x').error ?? '', /sources/)
  assert.equal(new Set(s.sources.map((x) => x.id)).size, 8)
  assert.equal(validateLiveSceneSet(s), null)
})

test('audio edits clamp gain and sync', () => {
  let s = addSource(empty(), 'camera', 'Cam').set
  s = setSourceAudio(s, 'src1', { gainDb: 99, syncMs: -900, muted: true })
  assert.deepEqual([s.sources[0]!.gainDb, s.sources[0]!.syncMs, s.sources[0]!.muted], [12, -500, true])
})

test('scene layout trims sources; layout and toggle never produce an invalid set', () => {
  let s = empty()
  for (let i = 0; i < 3; i++) s = addSource(s, 'text', `T${i}`).set
  s = addScene(s, '').set
  assert.equal(s.scenes[0]!.name, 'Scene 1')
  s = setSceneLayout(s, 'scene1', 'grid').set
  for (const id of ['src1', 'src2', 'src3']) s = toggleSceneSource(s, 'scene1', id).set
  assert.equal(s.scenes[0]!.sources.length, 3)
  const side = setSceneLayout(s, 'scene1', 'side-by-side')
  assert.equal(side.error, null)
  assert.deepEqual(side.set.scenes[0]!.sources, ['src1', 'src2'])
  const single = setSceneLayout(side.set, 'scene1', 'single').set
  assert.deepEqual(single.scenes[0]!.sources, ['src1'])
  const two = toggleSceneSource(single, 'scene1', 'src2')
  assert.match(two.error ?? '', /one source/)
  assert.equal(two.set, single)
})

test('rename ignores blank; remove scene keeps sources', () => {
  let s = addScene(addSource(empty(), 'display', 'Screen').set, 'Intro').set
  assert.equal(renameScene(s, 'scene1', '  ').scenes[0]!.name, 'Intro')
  assert.equal(renameScene(s, 'scene1', 'Main').scenes[0]!.name, 'Main')
  s = removeScene(s, 'scene1')
  assert.equal(s.scenes.length, 0)
  assert.equal(s.sources.length, 1)
})
