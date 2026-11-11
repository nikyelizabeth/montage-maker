import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clearRecentTypeFilter,
  countRecentByKind,
  filterRecentByTypes,
  isAllRecentTypes,
  parseRecentTypeFilter,
  recentTypeFilterEmptyTitle,
  recentTypeFilterLabel,
  toggleRecentTypeFilter
} from '../src/shared/hubRecentTypeFilter'
import type { RecentMeta } from '../src/shared/recentMeta'

const files = ['a.montage.json', 'b.montage.json', 'c.montage.json', 'd.montage.json']
const meta: RecentMeta = {
  'a.montage.json': { kind: 'video', at: 1 },
  'b.montage.json': { kind: 'music', at: 2 },
  'c.montage.json': { kind: 'music', at: 3 },
  'd.montage.json': { kind: 'combined', at: 4 }
}

test('parseRecentTypeFilter repairs bad input and normalizes all-three to empty', () => {
  assert.deepEqual(parseRecentTypeFilter(null), [])
  assert.deepEqual(parseRecentTypeFilter('not json'), [])
  assert.deepEqual(parseRecentTypeFilter('{"a":1}'), [])
  assert.deepEqual(parseRecentTypeFilter('["music",3,"bogus","music"]'), ['music'])
  assert.deepEqual(parseRecentTypeFilter('["video","music","combined"]'), [])
})

test('toggle and All reset', () => {
  assert.deepEqual(toggleRecentTypeFilter([], 'music'), ['music'])
  assert.deepEqual(toggleRecentTypeFilter(['music'], 'video'), ['music', 'video'])
  assert.deepEqual(toggleRecentTypeFilter(['music', 'video'], 'music'), ['video'])
  assert.deepEqual(toggleRecentTypeFilter(['video', 'music'], 'combined'), [])
  assert.deepEqual(clearRecentTypeFilter(), [])
  assert.equal(isAllRecentTypes([]), true)
  assert.equal(isAllRecentTypes(['music']), false)
})

test('counts and filter by each type + multi-select', () => {
  assert.deepEqual(countRecentByKind(files, meta), { video: 1, music: 2, combined: 1 })
  assert.deepEqual(filterRecentByTypes(files, meta, []), files)
  assert.deepEqual(filterRecentByTypes(files, meta, ['music']), ['b.montage.json', 'c.montage.json'])
  assert.deepEqual(filterRecentByTypes(files, meta, ['video']), ['a.montage.json'])
  assert.deepEqual(filterRecentByTypes(files, meta, ['combined']), ['d.montage.json'])
  assert.deepEqual(filterRecentByTypes(files, meta, ['video', 'combined']), ['a.montage.json', 'd.montage.json'])
  // Missing meta defaults to Video
  assert.deepEqual(filterRecentByTypes(['orphan.json'], undefined, ['video']), ['orphan.json'])
  assert.deepEqual(filterRecentByTypes(['orphan.json'], undefined, ['music']), [])
})

test('labels and empty titles', () => {
  assert.equal(recentTypeFilterLabel([]), 'Type')
  assert.equal(recentTypeFilterLabel(['music']), 'Type: Music')
  assert.equal(recentTypeFilterLabel(['video', 'music']), 'Type: 2 types')
  assert.equal(recentTypeFilterEmptyTitle(['music']), 'No Music projects yet')
  assert.equal(recentTypeFilterEmptyTitle(['video', 'combined']), 'No Video or Music Video projects yet')
})
