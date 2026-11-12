import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Publisher, Replica, type ReplicaMessage } from '../src/shared/replica'
import * as store from '../src/renderer/src/store/project'
import { startReplication, toShared } from '../src/renderer/src/store/replication'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number, from = 0): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${from + i}`,
    path: `C:/x/${from + i}.jpg`,
    name: `${from + i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

/** The real store feeding a replica through a publisher, with every message recorded. */
function wire(): { replica: Replica; sent: ReplicaMessage[]; stop: () => void; resyncs: () => number } {
  const replica = new Replica()
  const sent: ReplicaMessage[] = []
  let resyncs = 0
  const rep = startReplication((m) => {
    sent.push(m)
    if (replica.apply(m) === 'resync') resyncs++
  })
  rep.setViews(1)
  return { replica, sent, stop: rep.stop, resyncs: () => resyncs }
}

function same(replica: Replica): void {
  const s = store.getState()
  assert.ok(replica.state, 'replica has state')
  assert.deepEqual(replica.state!.project, s.project)
  assert.deepEqual({ ...replica.state!, project: null }, { ...toShared(s), project: null })
}

test('every kind of store change reaches a replica exactly', () => {
  const w = wire()
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(10) }, 'C:/p.montage.json')
  same(w.replica)
  store.edit('Change photo length', (d) => void (d.render.photoDuration = 9))
  same(w.replica)
  store.edit('Add media', (d) => void (d.media = items(14) as never))
  same(w.replica)
  store.edit('Drag', (d) => void (d.render.fps = 24), { coalesce: 'k' })
  store.edit('Drag', (d) => void (d.render.fps = 25), { coalesce: 'k' })
  same(w.replica)
  store.edit('Flag', (d) => void (d.media[0]!.missing = true), { record: false })
  same(w.replica)
  store.undo()
  same(w.replica)
  store.undo()
  same(w.replica)
  store.redo()
  same(w.replica)
  store.edit('Session', (d) => void (d.render.resolution = '1080x1920'), { coalesce: 'cancel-me' })
  assert.ok(store.cancelStep('cancel-me'))
  same(w.replica)
  store.markSaved('C:/p.montage.json')
  same(w.replica)
  assert.equal(w.replica.state!.dirty, false)
  store.setName('Holiday')
  assert.equal(w.replica.state!.name, 'Holiday')
  store.load({ ...p, media: items(3, 100) }, null, true)
  same(w.replica)
  assert.equal(w.resyncs(), 0, 'no message was ever missed or failed')
  w.stop()
})

test('small changes are deltas; a loaded project and the first message are snapshots', () => {
  const w = wire()
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(5) }, null)
  store.edit('Change', (d) => void (d.render.fps = 31))
  store.setName('x')
  assert.deepEqual(w.sent.slice(-3).map((m) => m.kind), ['snapshot', 'delta', 'delta'])
  const last = w.sent.at(-1)!
  assert.ok(last.kind === 'delta' && last.patches.length === 0 && last.meta.name === 'x', 'a name change sends no patches')
  w.stop()
})

test('revisions are consecutive and a delta names its base', () => {
  const w = wire()
  store.load({ ...store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 }), media: items(5) }, null)
  for (let i = 0; i < 4; i++) store.edit('Change', (d) => void (d.render.fps = 20 + i))
  for (let i = 1; i < w.sent.length; i++) {
    const m = w.sent[i]!
    assert.equal(m.rev, w.sent[i - 1]!.rev + 1)
    if (m.kind === 'delta') assert.equal(m.base, m.rev - 1)
  }
  w.stop()
})

test('a missed message is noticed and a snapshot repairs it', () => {
  const p = new Publisher()
  const replica = new Replica()
  const state = (n: number): ReturnType<typeof toShared> => ({ ...toShared(store.getState()), project: { ...store.getState().project, seed: n } })
  const a = p.update(state(1), null)!
  assert.equal(replica.apply(a), 'ok')
  const b = p.update(state(2), [{ op: 'replace', path: ['seed'], value: 2 }])!
  const c = p.update(state(3), [{ op: 'replace', path: ['seed'], value: 3 }])!
  // b is lost on the way.
  assert.equal(replica.apply(c), 'resync')
  assert.equal(replica.state!.project.seed, 1, 'the replica was not changed by the out-of-order delta')
  assert.equal(replica.apply(p.snapshot()!), 'ok')
  assert.equal(replica.state!.project.seed, 3)
  assert.equal(replica.apply(b), 'ok', 'a late delta from before the snapshot is ignored')
  assert.equal(replica.state!.project.seed, 3)
  const d = p.update(state(4), [{ op: 'replace', path: ['seed'], value: 4 }])!
  assert.equal(replica.apply(d), 'ok')
  assert.equal(replica.state!.project.seed, 4)
})

test('a delta that does not apply asks for a resync; an older snapshot is ignored', () => {
  const replica = new Replica()
  const s0 = toShared(store.getState())
  assert.equal(replica.apply({ kind: 'delta', rev: 2, base: 1, patches: [], meta: {} }), 'resync', 'no state yet')
  replica.apply({ kind: 'snapshot', rev: 5, state: s0 })
  assert.equal(replica.apply({ kind: 'delta', rev: 6, base: 5, patches: [{ op: 'replace', path: ['nope', 'deeper'], value: 1 }], meta: {} }), 'resync')
  assert.equal(replica.rev, 5)
  assert.equal(replica.apply({ kind: 'snapshot', rev: 3, state: { ...s0, name: 'old' } }), 'ok')
  assert.equal(replica.state!.name, s0.name, 'a snapshot older than the replica changes nothing')
})

test('a huge edit is sent as a snapshot, and an unchanged state sends nothing', () => {
  const p = new Publisher(10)
  const base = toShared(store.getState())
  p.update(base, null)
  const big = { ...base, project: { ...base.project, seed: 9 } }
  const m = p.update(big, [{ op: 'replace', path: ['media'], value: new Array(50).fill(0) }])!
  assert.equal(m.kind, 'snapshot')
  assert.equal(p.update(big, []), null)
  assert.equal(p.snapshot()!.rev, m.rev, 'asking for a snapshot uses no revision')
})

test('views never get the password record or the store counter', () => {
  const s = store.getState()
  const shared = toShared({ ...s, protection: { id: 'secret' } as never })
  assert.deepEqual(Object.keys(shared).sort(), ['dirty', 'filePath', 'historyRedo', 'historyUndo', 'name', 'project', 'ready', 'redoLabel', 'undoLabel'])
})

test('nothing is sent while no view is open, and a late view starts from a snapshot', () => {
  const sent: ReplicaMessage[] = []
  const rep = startReplication((m) => sent.push(m))
  store.load({ ...store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 }), media: items(4) }, null)
  store.edit('Change', (d) => void (d.render.fps = 40))
  assert.equal(sent.length, 0)
  rep.setViews(1)
  const snap = rep.snapshot()!
  const replica = new Replica()
  replica.apply(snap)
  store.edit('Change', (d) => void (d.render.fps = 41))
  for (const m of sent) assert.equal(replica.apply(m), 'ok')
  same(replica)
  rep.stop()
})
