import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApprovals, type ApprovalBinding } from '../src/main/opsApproval'
import { ViewClient, parseIntent, type Intent, type IntentResult } from '../src/shared/intents'
import type { LibraryOp } from '../src/shared/library'
import { allRefs } from '../src/shared/montage/edit'
import type { ReplicaMessage } from '../src/shared/replica'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const audits: unknown[] = []
const approvals = createApprovals()
const libOps: LibraryOp[] = []
;(globalThis as unknown as { window: unknown }).window = {
  api: {
    ops: {
      audit: async (e: unknown) => void audits.push(e),
      policy: async () => ({ allowProtected: false }),
      approve: async (b: ApprovalBinding, confirmed?: boolean) => approvals.mint(b, confirmed),
      redeem: async (t: string, b: ApprovalBinding) => approvals.redeem(t, b)
    },
    library: {
      op: async (o: LibraryOp) => {
        libOps.push(o)
        return { created: o.op === 'createFolder' ? 'newf' : undefined }
      }
    }
  }
}

const store = await import('../src/renderer/src/store/project')
const { applyIntent } = await import('../src/renderer/src/store/intents')
const { applyProjectOps, approveOps, planOps, redeemApproval, applyOps, undoLibraryOps } = await import('../src/renderer/src/store/ops')
const lib = await import('../src/renderer/src/store/library')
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

test('the assistant cannot apply without a main-redeemed approval of exactly this plan, and only once', async () => {
  load()
  const plan = planOps(addScene, 'assistant')
  assert.equal(plan.needsApproval, true)
  assert.equal(applyProjectOps(addScene, 'assistant').ok, false)
  // A plain hash, a made-up proof or no token is not an approval.
  assert.equal(applyProjectOps(addScene, 'assistant', { hash: plan.hash }).ok, false)
  assert.equal(await redeemApproval(addScene, 'assistant', 'wrong'), null)
  const token = await approveOps(addScene, 'assistant')
  assert.ok(token)
  const r = await applyOps(addScene, 'assistant', token!)
  assert.equal(r.ok, true)
  // Replay: the token is spent.
  assert.equal((await applyOps(addScene, 'assistant', token!)).ok, false)
})

test('an approval is void when the project changed since the plan, or the parameters differ', async () => {
  load()
  const token = await approveOps(addScene, 'assistant')
  store.edit('x', (d) => void (d.render.photoDuration = 7))
  assert.equal((await applyOps(addScene, 'assistant', token!)).ok, false)
  const t2 = await approveOps(addScene, 'assistant')
  const other = { ...addScene, ops: [{ ...addScene.ops[0], args: { before: 0, duration: 9, color: '#000000' } }] }
  assert.equal((await applyOps(other, 'assistant', t2!)).ok, false)
})

test('approvals are only minted for the assistant and the index; the person and views never need one', async () => {
  load()
  assert.equal(await approveOps(addScene, 'user'), null)
  assert.equal(await approveOps(addScene, 'view'), null)
  assert.ok(await approveOps(addScene, 'index'))
})

test('main refuses a destructive batch unless the approval carries the explicit confirmation', async () => {
  load()
  assert.equal(applyProjectOps(addScene, 'user').ok, true)
  const sc = store.getState().project.arrangement.scenes
  assert.ok(sc.length > 1)
  const rm = { v: 1, label: 'Remove scene', ops: [{ id: 'a', op: 'scene.remove', args: { id: sc[0].id } }] }
  assert.equal(await approveOps(rm, 'assistant'), null, 'no confirm flag: refused in main')
  assert.equal(await approveOps(rm, 'assistant', false), null)
  // A renderer that skips the UI and calls the bridge directly gets the same answer.
  const api = (globalThis as unknown as { window: { api: { ops: { approve: (b: unknown, c?: boolean) => Promise<string | null> } } } }).window.api.ops
  const plan = planOps(rm, 'assistant')
  assert.ok(plan.ok)
  const binding = { source: 'assistant', hash: plan.hash, ids: [], generation: 0, usesProtected: false, ops: ['scene.remove'] }
  assert.equal(await api.approve(binding), null)
  const token = await approveOps(rm, 'assistant', true)
  assert.ok(token)
  assert.equal((await applyOps(rm, 'assistant', token!)).ok, true)
  // a token minted for a safe batch cannot carry a destructive one
  load()
  const safeTok = await approveOps(addScene, 'assistant')
  assert.equal((await applyOps(rm, 'assistant', safeTok!)).ok, false)
})

test('a lock (forgetting the Library) drops the Library undo journal and voids open approvals', async () => {
  load()
  const batch = { v: 1, label: 'Make folder', ops: [{ id: 'a', op: 'library.createFolder', args: { name: 'New' } }] }
  assert.equal((await applyOps(batch, 'user')).ok, true)
  assert.deepEqual(libOps.at(-1), { op: 'createFolder', name: 'New', parent: null })
  const tok = await approveOps(batch, 'assistant')
  lib.forgetLibrary()
  assert.equal(await undoLibraryOps(), false)
  assert.equal((await applyOps(batch, 'assistant', tok!)).ok, false)
})

test('undoing a created folder deletes the folder with the id main returned', async () => {
  load()
  const batch = { v: 1, label: 'Make folder', ops: [{ id: 'a', op: 'library.createFolder', args: { name: 'New' } }] }
  assert.equal((await applyOps(batch, 'user')).ok, true)
  assert.equal(await undoLibraryOps(), true)
  assert.deepEqual(libOps.at(-1), { op: 'deleteFolder', id: 'newf' })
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
        const r = applyIntent(JSON.parse(JSON.stringify(i)), rep.rev, 'timeline')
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
