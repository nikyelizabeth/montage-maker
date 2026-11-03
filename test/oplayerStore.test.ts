import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ViewClient, parseIntent, type Intent, type IntentResult } from '../src/shared/intents'
import { allRefs } from '../src/shared/montage/edit'
import type { ReplicaMessage } from '../src/shared/replica'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const audits: unknown[] = []
;(globalThis as unknown as { window: unknown }).window = { api: { ops: { audit: async (e: unknown) => void audits.push(e) }, library: {} } }

const store = await import('../src/renderer/src/store/project')
const { applyIntent } = await import('../src/renderer/src/store/intents')
const { applyProjectOps, planOps } = await import('../src/renderer/src/store/ops')
const { startReplication } = await import('../src/renderer/src/store/replication')

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `m${i}`, path: `C:/x/${i}.jpg`, name: `${i}.jpg`, kind: 'image' as const, naturalDuration: null, width: 10, height: 10, durationOverride: null, filter: 'inherit' as const, panels: [] }))

function load(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(6) }, 'C:/p.montage.json')
}

const gain = (g: number): unknown => ({ v: 1, label: 'Volume', ops: [{ id: 'a', op: 'audio.setGain', args: { id: 't', gain: g } }] })
const addScene = { v: 1, label: 'Add scenes', ops: [{ id: 'a', op: 'scene.add', args: { before: 0, duration: 2, color: '#000000' } }, { id: 'b', op: 'scene.add', args: { duration: 3, color: '#111111' } }] }

test('a batch is exactly one undo step and Undo restores the project', () => {
  load()
  const before = store.getState().project
  const r = applyProjectOps(addScene, 'user')
  assert.equal(r.ok, true)
  assert.equal(store.getState().project.arrangement.scenes.length, before.arrangement.scenes.length + 2)
  assert.equal(store.getState().undoLabel, 'Add scenes')
  store.undo()
  assert.equal(store.getState().project.arrangement.scenes.length, before.arrangement.scenes.length)
  assert.equal(store.getState().undoLabel, null)
})

test('dry run leaves the store alone; a failing batch applies nothing; the audit holds no labels', () => {
  load()
  const rev = store.getState().revision
  const plan = planOps(addScene)
  assert.equal(plan.ok, true)
  assert.equal(store.getState().revision, rev)
  const bad = applyProjectOps({ v: 1, label: 'Secret title', ops: [{ id: 'a', op: 'scene.add', args: { duration: 2, color: '#000000' } }, { id: 'b', op: 'scene.remove', args: { id: 'nope' } }] }, 'user')
  assert.equal(bad.ok, false)
  assert.equal(store.getState().revision, rev)
  assert.ok(audits.length > 0)
  assert.ok(!JSON.stringify(audits).includes('Secret'))
})

test('the assistant cannot apply without the approval of exactly this plan, and only once', () => {
  load()
  const plan = planOps(addScene, 'assistant')
  assert.equal(plan.needsApproval, true)
  assert.equal(applyProjectOps(addScene, 'assistant').ok, false)
  assert.equal(applyProjectOps(addScene, 'assistant', 'wrong').ok, false)
  assert.equal(applyProjectOps(addScene, 'assistant', plan.hash).ok, true)
  assert.equal(applyProjectOps(addScene, 'assistant', plan.hash).ok, false)
})

test('an approval is void when the project changed since the plan', () => {
  load()
  const plan = planOps(addScene, 'assistant')
  store.edit('x', (d) => void (d.render.photoDuration = 7))
  assert.equal(applyProjectOps(addScene, 'assistant', plan.hash).ok, false)
})

test('an ops intent from a view runs as source view, is stale-checked, and parseIntent enforces the caps', () => {
  const queue: ReplicaMessage[] = []
  const rep = startReplication((m) => queue.push(m))
  rep.setViews(1)
  load()
  const results: IntentResult[] = []
  const client: ViewClient = new ViewClient(
    {
      request: () => {
        const s = rep.snapshot()
        if (s) queue.push(s)
      },
      sendIntent: (i: Intent) => {
        const r = applyIntent(JSON.parse(JSON.stringify(i)), rep.rev)
        results.push(r)
        client.result(r)
      }
    },
    () => {}
  )
  client.start()
  while (queue.length) client.message(queue.shift() as ReplicaMessage)
  const n = store.getState().project.arrangement.scenes.length
  assert.equal(client.ops(addScene as never), true)
  assert.deepEqual(results.at(-1), { ok: true })
  assert.equal(store.getState().project.arrangement.scenes.length, n + 2)
  assert.equal(store.getState().undoLabel, 'Add scenes')
  // The view did not take the editor's new revision yet: its next intent is stale.
  assert.equal(client.ops(addScene as never), true)
  assert.deepEqual(results.at(-1), { ok: false, reason: 'stale' })
  rep.stop()
  assert.equal(parseIntent({ kind: 'ops', id: 1, baseRev: 0, batch: { v: 1, label: 'x', ops: [] } }), null)
  assert.equal(parseIntent({ kind: 'ops', id: 1, baseRev: 0, batch: addScene })?.kind, 'ops')
  assert.ok(allRefs)
  void gain
})

test('mixed project and Library batches are refused in either order and change nothing', async () => {
  load()
  const rev = store.getState().revision
  const a = { v: 1, label: 'x', ops: [{ id: 'a', op: 'library.setFavorite', args: { ids: ['z'], favorite: true } }, { id: 'b', op: 'scene.add', args: { duration: 2, color: '#000000' } }] }
  const b = { v: 1, label: 'x', ops: [a.ops[1], a.ops[0]] }
  const { applyOps } = await import('../src/renderer/src/store/ops')
  assert.equal((await applyOps(a, 'user')).ok, false)
  assert.equal((await applyOps(b, 'user')).ok, false)
  assert.equal(store.getState().revision, rev)
})
