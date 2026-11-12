import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ViewClient, parseIntent, type Intent, type IntentResult } from '../src/shared/intents'
import type { ReplicaMessage } from '../src/shared/replica'
import * as store from '../src/renderer/src/store/project'
import { applyIntent } from '../src/renderer/src/store/intents'
import { startReplication, toShared } from '../src/renderer/src/store/replication'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/x/${i}.jpg`,
    name: `${i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

/** The real store (the editor) and a ViewClient joined by an in-memory "main process". Intents are answered at once; messages wait for `pump`. */
function rig(): { client: ViewClient; requests: () => number; results: IntentResult[]; stop: () => void; pump: () => void } {
  const results: IntentResult[] = []
  let requests = 0
  const queue: ReplicaMessage[] = []
  const rep = startReplication((m) => queue.push(m))
  rep.setViews(1)
  const client: ViewClient = new ViewClient(
    {
      request: () => {
        requests++
        const s = rep.snapshot()
        if (s) queue.push(s)
      },
      sendIntent: (i: Intent) => {
        const r = applyIntent(JSON.parse(JSON.stringify(i)), rep.rev, 'timeline')
        results.push(r)
        client.result(r)
      }
    },
    () => {}
  )
  const pump = (): void => {
    while (queue.length) client.message(queue.shift() as ReplicaMessage)
  }
  return { client, requests: () => requests, results, stop: rep.stop, pump }
}

function load(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(6) }, 'C:/p.montage.json')
}

test('parseIntent accepts well formed intents and rejects malformed ones', () => {
  const ok = { kind: 'edit', id: 1, baseRev: 3, label: 'x', patches: [{ op: 'replace', path: ['render', 'photoDuration'], value: 4 }], coalesce: 'k' }
  assert.deepEqual(parseIntent(ok), ok)
  assert.deepEqual(parseIntent({ kind: 'undo', id: 2, baseRev: 0, extra: 1 }), { kind: 'undo', id: 2, baseRev: 0 })
  for (const bad of [
    null,
    'x',
    { ...ok, kind: 'save' },
    { ...ok, id: -1 },
    { ...ok, baseRev: 1.5 },
    { ...ok, label: '' },
    { ...ok, patches: [] },
    { ...ok, patches: [{ op: 'move', path: ['a'] }] },
    { ...ok, patches: [{ op: 'replace', path: [], value: 1 }] },
    { ...ok, patches: [{ op: 'replace', path: ['__proto__', 'x'], value: 1 }] },
    { ...ok, coalesce: 5 }
  ])
    assert.equal(parseIntent(bad), null, JSON.stringify(bad))
})

test('a view edit is one undo step, coalesces, and the replica equals the editor afterwards', () => {
  const r = rig()
  load()
  r.client.start()
  r.pump()
  assert.ok(r.client.ready)
  const dur = (): number => store.getState().project.render.photoDuration
  const start = dur()
  assert.equal(r.client.edit('Photo length', (d) => void (d.render.photoDuration = 7)), true)
  r.pump()
  assert.equal(r.results[0].ok, true)
  assert.equal(dur(), 7)
  assert.equal(store.getState().undoLabel, 'Photo length')
  assert.equal(r.client.replica.state?.undoLabel, 'Photo length')
  assert.deepEqual(r.client.replica.state?.project, store.getState().project)
  // Two edits with one coalesce key are a single step: one undo takes both back.
  r.client.edit('Length', (d) => void (d.render.photoDuration = 8), { coalesce: 'len' })
  r.pump()
  r.client.edit('Length', (d) => void (d.render.photoDuration = 9), { coalesce: 'len' })
  r.pump()
  assert.equal(dur(), 9)
  r.client.undo()
  r.pump()
  assert.equal(dur(), 7, 'undo took back the coalesced step only')
  assert.deepEqual(r.client.replica.state, toShared(store.getState()))
  r.client.redo()
  r.pump()
  assert.equal(dur(), 9)
  r.client.undo()
  r.pump()
  r.client.undo()
  r.pump()
  assert.equal(dur(), start)
  assert.equal(r.client.undo(), false, 'nothing left to undo: no intent is sent')
  assert.deepEqual(r.client.replica.state, toShared(store.getState()))
  r.stop()
})

test('the editor settles what the view could not (arrangement follows a media change)', () => {
  const r = rig()
  load()
  r.client.start()
  r.pump()
  const before = store.getState().project.arrangement
  r.client.edit('Add media', (d) => void (d.media = items(9) as never))
  r.pump()
  const s = store.getState().project
  assert.equal(s.media.length, 9)
  assert.notEqual(s.arrangement, before, 'settle ran in the editor')
  assert.deepEqual(r.client.replica.state?.project, s, 'the replica got the editor’s final patches')
  r.stop()
})

test('a stale intent changes nothing, and the view re-syncs once', () => {
  const r = rig()
  load()
  r.client.start()
  r.pump()
  const reqs = r.requests()
  // The editor moves on while the view is still on the old revision (its message is "in flight").
  store.edit('Editor edit', (d) => void (d.render.photoDuration = 5))
  assert.equal(r.client.edit('Stale', (d) => void (d.render.photoDuration = 11)), true)
  assert.deepEqual(r.results.at(-1), { ok: false, reason: 'stale' })
  assert.equal(store.getState().project.render.photoDuration, 5)
  assert.equal(r.requests(), reqs + 1)
  // Waiting for the snapshot: no new intents, and the returning delta doesn't ask again.
  assert.equal(r.client.edit('Blocked', (d) => void (d.render.photoDuration = 12)), false)
  assert.equal(r.client.undo(), false)
  r.pump()
  assert.equal(r.requests(), reqs + 1)
  assert.ok(r.client.ready)
  assert.deepEqual(r.client.replica.state?.project, store.getState().project)
  r.stop()
})

test('a view asks for a snapshot only once while it waits', () => {
  let asked = 0
  const c = new ViewClient({ request: () => void asked++, sendIntent: () => {} }, () => {})
  c.start()
  c.start()
  c.message({ kind: 'delta', rev: 3, base: 2, patches: [], meta: {} })
  c.message({ kind: 'delta', rev: 4, base: 3, patches: [], meta: {} })
  assert.equal(asked, 1)
})

test('applyIntent: invalid payloads and failing patches leave the project alone', () => {
  const r = rig()
  load()
  const rev = (): number => 0
  assert.deepEqual(applyIntent({ kind: 'edit' }, rev, 'timeline'), { ok: false, reason: 'invalid' })
  const before = store.getState().project
  const bad = { kind: 'edit', id: 1, baseRev: 0, label: 'x', patches: [{ op: 'replace', path: ['arrangement', 'nope', 'x', 'y'], value: 1 }] }
  assert.deepEqual(applyIntent(bad, rev, 'timeline'), { ok: false, reason: 'failed' })
  assert.equal(store.getState().project, before)
  // DAW-CARRY-5c: a root the panel never edits is refused unrun.
  const unknownRoot = { kind: 'edit', id: 3, baseRev: 0, label: 'x', patches: [{ op: 'replace', path: ['nope', 'x', 'y'], value: 1 }] }
  assert.deepEqual(applyIntent(unknownRoot, rev, 'timeline'), { ok: false, reason: 'invalid' })
  assert.deepEqual(applyIntent({ kind: 'edit', id: 4, baseRev: 0, label: 'x', patches: [{ op: 'replace', path: ['render', 'resolution'], value: '1x1' }] }, rev, 'jobs'), { ok: false, reason: 'invalid' })
  assert.equal(store.getState().project, before)
  // DAW-CARRY-5: a music panel's edit outside Project.music, and anything from a Browser/unknown window, is refused unrun.
  const render = { kind: 'edit', id: 2, baseRev: 0, label: 'x', patches: [{ op: 'replace', path: ['render', 'resolution'], value: '1x1' }] }
  assert.deepEqual(applyIntent(render, rev, 'musicMixer'), { ok: false, reason: 'invalid' })
  assert.deepEqual(applyIntent(render, rev, 'browser'), { ok: false, reason: 'invalid' })
  assert.deepEqual(applyIntent(render, rev, null), { ok: false, reason: 'invalid' })
  assert.equal(store.getState().project, before)
  r.stop()
})
