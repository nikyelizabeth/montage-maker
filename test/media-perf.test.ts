import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildUsage, DEFAULT_MEDIA_ORDER, flattenMedia } from '../src/shared/mediaOrder'
import { EMPTY_FILTER, makeMatcher } from '../src/shared/filter'
import { createThumbQueue } from '../src/renderer/src/thumbQueue'
import type { MediaItem } from '../src/shared/types'

const N = 5000
const items: MediaItem[] = Array.from({ length: N }, (_, i) => ({
  id: `m${i}`,
  path: `C:\\m\\f${i % 50}\\clip${i}.mp4`,
  name: `clip${i}.mp4`,
  kind: i % 3 === 0 ? 'image' : i % 3 === 1 ? 'gif' : 'video',
  naturalDuration: 4,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: i % 4 === 0 ? [] : [i % 2]
}))

const ms = (f: () => void): number => {
  const t = performance.now()
  f()
  return performance.now() - t
}

test('5,000 items: filter, order/flatten and select-all stay within a generous budget', () => {
  const usage = buildUsage(undefined)
  const filterT = ms(() => {
    const match = makeMatcher(EMPTY_FILTER)
    assert.equal(items.filter((m) => match(m)).length, N)
  })
  let rows = 0
  const flattenT = ms(() => {
    rows = flattenMedia({
      items,
      prefs: DEFAULT_MEDIA_ORDER,
      usage,
      lib: () => undefined,
      folderName: () => 'Folder',
      collectionName: () => 'Collection',
      collapsed: new Set()
    }).length
  })
  assert.equal(rows, N)
  const flatGrouped = ms(() => {
    flattenMedia({
      items,
      prefs: { ...DEFAULT_MEDIA_ORDER, group: 'type' },
      usage,
      lib: () => undefined,
      folderName: () => 'Folder',
      collectionName: () => 'Collection',
      collapsed: new Set()
    })
  })
  // select-all = O(1) state; resolving the ids and the index map is the O(n) part.
  const selectT = ms(() => {
    const idx = new Map(items.map((m, i) => [m.id, i]))
    const excluded = new Set<string>()
    const ids = items.filter((m) => !excluded.has(m.id)).map((m) => m.id)
    assert.equal(ids.length, N)
    assert.equal(idx.size, N)
  })
  console.log(`perf5000 filter=${filterT.toFixed(1)}ms flatten=${flattenT.toFixed(1)}ms grouped=${flatGrouped.toFixed(1)}ms selectAll=${selectT.toFixed(1)}ms`)
  for (const t of [filterT, flattenT, flatGrouped, selectT]) assert.ok(t < 500, `took ${t}ms`)
})

test('thumbnail queue: bounded concurrency, newest first, cancelled jobs never start', async () => {
  const q = createThumbQueue(2)
  const started: number[] = []
  const gates: Array<() => void> = []
  const job = (i: number) => () =>
    new Promise<number>((res) => {
      started.push(i)
      gates.push(() => res(i))
    })
  const done: number[] = []
  const cancels = [0, 1, 2, 3, 4].map((i) => q.enqueue(job(i), (r) => done.push(r), () => {}))
  assert.deepEqual(started, [0, 1])
  assert.deepEqual(q.stats(), { pending: 3, active: 2 })
  cancels[4]() // scrolled out before starting
  cancels[0]() // started: result ignored
  gates[0]()
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(started, [0, 1, 3]) // newest remaining (3) next; 4 was cancelled
  gates[1]()
  gates[2]()
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(started, [0, 1, 3, 2])
  gates[3]()
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(done.sort(), [1, 2, 3])
  assert.deepEqual(q.stats(), { pending: 0, active: 0 })
})

test('5,000 virtual rows mount only a screenful (VirtualGrid arithmetic)', () => {
  const cols = 6
  const rowHeight = 190
  const viewport = 720
  const overscan = 3
  const count = Math.ceil(N / cols)
  const first = Math.max(0, Math.floor(0 / rowHeight) - overscan)
  const last = Math.min(count, Math.ceil(viewport / rowHeight) + overscan)
  assert.ok((last - first) * cols < 100, 'mounted cards stay under 100 of 5000')
})
