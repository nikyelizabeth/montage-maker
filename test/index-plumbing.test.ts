import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CommitGuard } from '../src/main/library/commit'
import { counts } from '../src/main/library/indexCounts'
import { scheduler } from '../src/main/scheduler'
import { dropDerived, type Asset, type DomainIndex } from '../src/shared/library'
import { ANALYSIS_VERSION } from '../src/shared/mediaIndex'

const asset = (id: string, extra: Partial<Asset> = {}): Asset =>
  ({ id, prep: 'ready', version: 1, kind: 'video', duration: 5, size: 10, mtimeMs: 20, storage: { type: 'reference' }, ...extra }) as unknown as Asset
const analysed = (id: string): Asset => asset(id, { analysis: { v: ANALYSIS_VERSION, at: 'x', source: '10|20', version: 1 } as Asset['analysis'] })
const index = (domain: string | null, assets: Asset[]): DomainIndex => ({ domain, assets, folders: [], collections: [], references: [], recent: [] }) as unknown as DomainIndex

test('commit guard: commits when nothing changed and the area is open', () => {
  const g = new CommitGuard()
  const t = g.begin('a')
  let wrote = 0
  assert.equal(g.commit(t, () => true, () => wrote++), true)
  assert.equal(wrote, 1)
})

test('commit guard: a locked area or an invalidated item is not written', () => {
  const g = new CommitGuard()
  let wrote = 0
  const t1 = g.begin('a')
  assert.equal(g.commit(t1, () => false, () => wrote++), false)
  const t2 = g.begin('a')
  g.invalidate(['a'])
  assert.equal(g.commit(t2, () => true, () => wrote++), false)
  // Other items are unaffected; invalidating everything (lock, library switch) affects all tickets.
  const t3 = g.begin('b')
  g.invalidate(['a'])
  assert.equal(g.valid(t3), true)
  g.invalidate()
  assert.equal(g.valid(t3), false)
  assert.equal(wrote, 0)
  // A ticket taken after the change is good again.
  assert.equal(g.commit(g.begin('a'), () => true, () => wrote++), true)
})

test('transfer drops analysis and other derived fields (analysis follows the asset, never the copy)', () => {
  const a = analysed('x')
  Object.assign(a, { prepared: { steps: [] }, plainCopy: true, moving: { from: null } })
  dropDerived(a)
  for (const k of ['analysis', 'prepared', 'plainCopy', 'moving', 'prepError'] as const) assert.equal(k in a, false, k)
  assert.equal(a.id, 'x')
})

test('status counts: a locked area is not counted at all', () => {
  const plain = index(null, [analysed('p1'), asset('p2')])
  const prot = index('d1', [analysed('q1'), asset('q2'), asset('q3')])
  assert.deepEqual(counts([plain, prot], { unlocked: () => true }), { done: 2, waiting: 3 })
  assert.deepEqual(counts([plain, prot], { unlocked: () => false }), { done: 1, waiting: 1 })
})

test('status counts: protected items waiting are not counted when protected indexing is off', () => {
  const plain = index(null, [asset('p2')])
  const prot = index('d1', [analysed('q1'), asset('q2')])
  assert.deepEqual(counts([plain, prot], { unlocked: () => true, indexProtected: false }), { done: 1, waiting: 1 })
})

test('scheduler: the index lane runs one at a time', async () => {
  let live = 0
  let peak = 0
  const task = (): Promise<void> =>
    scheduler.run({ lane: 'index', priority: 'background', threads: 1, memMB: 10 }, async () => {
      live++
      peak = Math.max(peak, live)
      await new Promise((r) => setTimeout(r, 15))
      live--
    })
  await Promise.all([task(), task(), task()])
  assert.equal(peak, 1)
})
