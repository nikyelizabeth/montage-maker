import test from 'node:test'
import assert from 'node:assert/strict'
import {
  hideFromHome,
  homeLibraryCandidates,
  homeProjectFiles,
  parsePathList,
  pinToHome,
  REMOVE_FROM_HOME_CONFIRM,
  restoreToHome,
  unpinFromHome
} from '../src/shared/homeProjects'

test('parsePathList drops junk', () => {
  assert.deepEqual(parsePathList(null), [])
  assert.deepEqual(parsePathList('not-json'), [])
  assert.deepEqual(parsePathList('["a","a",""]'), ['a'])
})

test('hide / restore persist only on Home', () => {
  const hidden = hideFromHome([], 'C:\\a.montage.json')
  assert.deepEqual(hidden, ['C:\\a.montage.json'])
  assert.deepEqual(hideFromHome(hidden, 'C:\\a.montage.json'), hidden)
  assert.deepEqual(restoreToHome(hidden, 'C:\\a.montage.json'), [])
})

test('homeProjectFiles merges recent + pinned minus hidden', () => {
  const recent = ['r1', 'r2', 'r3']
  const pinned = ['p1', 'r2']
  const hidden = ['r2']
  assert.deepEqual(homeProjectFiles(recent, pinned, hidden, 8), ['r1', 'r3', 'p1'])
  assert.deepEqual(homeProjectFiles(recent, pinned, hidden, 2), ['r1', 'r3'])
})

test('pinToHome clears a hide entry', () => {
  const { pinned, hidden } = pinToHome(['x'], ['y', 'z'], 'y')
  assert.deepEqual(pinned, ['x', 'y'])
  assert.deepEqual(hidden, ['z'])
})

test('unpinFromHome drops only the pin', () => {
  assert.deepEqual(unpinFromHome(['a', 'b'], 'a'), ['b'])
})

test('homeLibraryCandidates lists hidden first for restore', () => {
  assert.deepEqual(homeLibraryCandidates(['r1'], ['p1'], ['h1', 'r1']), ['h1', 'r1', 'p1'])
})

test('REMOVE_FROM_HOME_CONFIRM names the project', () => {
  assert.match(REMOVE_FROM_HOME_CONFIRM('Demo Song'), /Demo Song/)
  assert.match(REMOVE_FROM_HOME_CONFIRM('Demo Song'), /library and on disk/)
})
