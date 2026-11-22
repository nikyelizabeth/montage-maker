/**
 * IMG-sync-edits (IG-4): copy/paste sync checklist + batch via existing job queue.
 * Originals never rewritten; protected media bytes never dumped; decoy stays default-deny.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { decoyAllows } from '../src/main/decoy'
import {
  enqueueImageSync,
  imageSyncResults,
  listImageSyncJobs,
  resetImageSyncEditsForTests
} from '../src/main/imageSyncEdits'
import {
  applySyncChecklist,
  cleanSyncChecklist,
  planSyncBatch,
  presentSyncGroups,
  syncGroupPresent
} from '../src/shared/imageSyncEdits'
import { cleanQuickEdit, identityQuickEdit } from '../src/shared/imageQuickEdit'

sharp.cache(false)

const SYNC_CHANNELS = [
  'image:studio-pick',
  'image:studio-pick-many',
  'image:studio-open',
  'image:studio-export',
  'image:studio-sync'
] as const

test('checklist: only present groups offered; hostile ids dropped; apply keeps unticked fields', () => {
  const src = cleanQuickEdit({
    turn: 90,
    crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
    adjust: { ...identityQuickEdit().adjust, exposure: 1 },
    filter: { name: 'sepia', strength: 0.8 }
  })
  const dst = cleanQuickEdit({
    turn: 180,
    adjust: { ...identityQuickEdit().adjust, contrast: 0.5 },
    filter: { name: 'cool', strength: 1 }
  })
  assert.deepEqual(
    presentSyncGroups(src).map((g) => g.id),
    ['turn', 'crop', 'adjust', 'filter']
  )
  // UIREVIEW-IMG-sync-edits M2: Copy/Sync stay off when the stack is empty (nothing present).
  assert.equal(presentSyncGroups(identityQuickEdit()).length, 0)
  assert.equal(syncGroupPresent(identityQuickEdit(), 'turn'), false)
  assert.deepEqual(cleanSyncChecklist(['adjust', 'nope', 'turn', 'turn']), ['turn', 'adjust'])

  const onlyAdjust = applySyncChecklist(src, dst, ['adjust'])
  assert.equal(onlyAdjust.turn, 180, 'unticked turn kept from target')
  assert.equal(onlyAdjust.adjust.exposure, 1)
  assert.equal(onlyAdjust.adjust.contrast, 0)
  assert.equal(onlyAdjust.filter?.name, 'cool')
  assert.equal(onlyAdjust.crop, undefined)

  const turnAndFilter = applySyncChecklist(src, dst, ['turn', 'filter'])
  assert.equal(turnAndFilter.turn, 90)
  assert.equal(turnAndFilter.filter?.name, 'sepia')
  assert.equal(turnAndFilter.adjust.contrast, 0.5)
})

test('planSyncBatch: many targets, stacks only (no file paths written)', () => {
  const source = { turn: 90, adjust: { exposure: 0.5 } }
  const planned = planSyncBatch(
    source,
    [
      { path: 'a.jpg', stack: identityQuickEdit() },
      { path: 'b.jpg', stack: { turn: 180, adjust: { contrast: 1 } } },
      { path: '', stack: identityQuickEdit() }
    ],
    ['turn']
  )
  assert.equal(planned.length, 2)
  assert.equal(planned[0]!.stack.turn, 90)
  assert.equal(planned[1]!.stack.turn, 90)
  assert.equal(planned[1]!.stack.adjust.contrast, 1, 'unticked adjust kept')
  assert.equal(planned[0]!.unchanged, false)
})

test('enqueueImageSync: job type image-sync; results for persistence; source bytes unchanged', async () => {
  resetImageSyncEditsForTests()
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-img-sync-'))
  const srcFile = path.join(dir, 'src.png')
  await sharp({ create: { width: 8, height: 4, channels: 3, background: '#112233' } }).png().toFile(srcFile)
  const before = await readFile(srcFile)
  try {
    const source = cleanQuickEdit({ turn: 90, adjust: { ...identityQuickEdit().adjust, exposure: 1 } })
    const r = enqueueImageSync({
      source,
      groups: ['turn', 'adjust'],
      targets: [
        { path: path.join(dir, 'a.jpg'), stack: identityQuickEdit() },
        { path: path.join(dir, 'b.jpg'), stack: { turn: 180 } }
      ]
    })
    assert.equal(r.ok, true)
    if (!r.ok) return
    assert.equal(r.count, 2)
    assert.equal(r.results[0]!.stack.turn, 90)
    assert.equal(r.results[1]!.stack.turn, 90)

    const listed = listImageSyncJobs().filter((j) => j.id === r.id)
    assert.equal(listed.length, 1)
    assert.equal(listed[0]!.type, 'image-sync')
    assert.equal(listed[0]!.total, 2)

    const persisted = imageSyncResults(r.id)
    assert.ok(persisted && persisted.length === 2)

    await new Promise((res) => setTimeout(res, 50))
    assert.ok(before.equals(await readFile(srcFile)), 'source image bytes unchanged by sync job')

    const empty = enqueueImageSync({ source, groups: [], targets: [{ path: 'x.jpg' }] })
    assert.equal(empty.ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('decoy cannot reach Image Studio sync channels', () => {
  for (const ch of [...SYNC_CHANNELS, 'image:studio-sync-batch']) {
    assert.equal(decoyAllows(ch), false, ch)
  }
})
