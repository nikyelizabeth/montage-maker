import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  aggregateTasks,
  backlinksFor,
  buildWikiLink,
  extractTasks,
  extractWikiLinks,
  insertTaskInText,
  syncWikiLinks,
  toggleTaskInText
} from '../src/shared/documents/graph'
import { applyDocumentOp } from '../src/shared/documents/ops'
import { emptyProjectDocuments, type ProjectDocumentsBlock } from '../src/shared/documents/projectDocuments'
import { linkStatus } from '../src/shared/documents/model'
import { listVersionSnapshots, pinnedVersionAvailable, restoreDocumentVersion, saveDocumentVersion } from '../src/shared/documents/versions'

function seedTwoNotes(): ProjectDocumentsBlock {
  let block = emptyProjectDocuments({ id: 'p', name: 'P', profileId: 'p1' })
  const a = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'note-a',
    name: 'Alpha',
    format: 'markdown',
    profileId: 'p1'
  })
  assert.ok(!('refused' in a))
  block = a.block
  const b = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'note-b',
    name: 'Beta',
    format: 'markdown',
    profileId: 'p1'
  })
  assert.ok(!('refused' in b))
  return b.block
}

test('wiki links extract and skip timecode links', () => {
  const text = `See ${buildWikiLink('Alpha', { heading: 'Chorus' })} and [[tc:00:01.000|hit]] and [[note-b|Beta label]]`
  const links = extractWikiLinks(text)
  assert.equal(links.length, 2)
  assert.equal(links[0].target, 'Alpha')
  assert.equal(links[0].heading, 'Chorus')
  assert.equal(links[1].target, 'note-b')
  assert.equal(links[1].label, 'Beta label')
})

test('syncWikiLinks adds AssetLinks and refuses cycles', () => {
  let block = seedTwoNotes()
  const setA = applyDocumentOp(block, {
    type: 'documents.setText',
    id: 'note-a',
    text: 'points to [[Beta]]\n'
  })
  assert.ok(!('refused' in setA))
  block = setA.block
  const syncA = syncWikiLinks(block, 'note-a')
  assert.equal(syncA.refused.length, 0)
  block = syncA.block
  const a = block.set.documents.find((d) => d.id === 'note-a')!
  assert.ok(a.links.some((l) => l.to === 'note-b' && l.id.startsWith('wiki:')))

  const setB = applyDocumentOp(block, {
    type: 'documents.setText',
    id: 'note-b',
    text: 'cycle back [[Alpha]]\n'
  })
  assert.ok(!('refused' in setB))
  block = setB.block
  const syncB = syncWikiLinks(block, 'note-b')
  assert.ok(syncB.refused.some((r) => r.startsWith('cycle:')))
  const b = syncB.block.set.documents.find((d) => d.id === 'note-b')!
  assert.equal(b.links.filter((l) => l.id.startsWith('wiki:')).length, 0)
})

test('backlinks list inbound wiki hits within the same profile only', () => {
  let block = seedTwoNotes()
  const other = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'note-x',
    name: 'Other profile',
    format: 'markdown',
    profileId: 'p2'
  })
  assert.ok(!('refused' in other))
  block = other.block
  const setA = applyDocumentOp(block, {
    type: 'documents.setText',
    id: 'note-a',
    text: 'see [[Beta#Intro]]\n'
  })
  assert.ok(!('refused' in setA))
  block = setA.block
  // Other-profile body mentioning Beta must not appear in p1 backlinks.
  block = {
    ...block,
    bodies: {
      ...block.bodies,
      'note-x': { format: 'markdown', text: 'leak [[Beta]]\n' }
    }
  }
  block = syncWikiLinks(block, 'note-a').block
  const hits = backlinksFor(block, 'note-b')
  assert.ok(hits.some((h) => h.fromId === 'note-a' && h.heading === 'Intro'))
  assert.ok(!hits.some((h) => h.fromId === 'note-x'))
})

test('save and restore versions keep pinned availableVersions', () => {
  let block = seedTwoNotes()
  block = (applyDocumentOp(block, { type: 'documents.setText', id: 'note-a', text: 'v1 body' }) as { block: ProjectDocumentsBlock }).block
  const saved = saveDocumentVersion(block, 'note-a', 1000)
  assert.ok(!('refused' in saved))
  block = saved
  assert.equal(block.set.documents.find((d) => d.id === 'note-a')!.version, 2)
  assert.ok(listVersionSnapshots(block, 'note-a').some((s) => s.version === 1 && s.body.text === 'v1 body'))

  block = (applyDocumentOp(block, { type: 'documents.setText', id: 'note-a', text: 'v2 body' }) as { block: ProjectDocumentsBlock }).block
  const saved2 = saveDocumentVersion(block, 'note-a', 2000)
  assert.ok(!('refused' in saved2))
  block = saved2

  // Pin from B to A's version 1
  const a = block.set.documents.find((d) => d.id === 'note-a')!
  block = {
    ...block,
    set: {
      ...block.set,
      documents: block.set.documents.map((d) =>
        d.id === 'note-b'
          ? {
              ...d,
              links: [{ id: 'pin1', from: 'note-b', to: 'note-a', mode: 'pinned', pinnedVersion: 1 }]
            }
          : d
      )
    }
  }
  assert.equal(linkStatus(block.set, block.set.documents.find((d) => d.id === 'note-b')!.links[0]), 'ok')
  assert.equal(pinnedVersionAvailable(block, 'note-a', 1), true)

  block = (applyDocumentOp(block, { type: 'documents.setText', id: 'note-a', text: 'v3 tip' }) as { block: ProjectDocumentsBlock }).block
  const restored = restoreDocumentVersion(block, 'note-a', 1, 3000)
  assert.ok(!('refused' in restored))
  block = restored
  assert.equal(block.bodies['note-a'].text, 'v1 body')
  assert.equal(linkStatus(block.set, block.set.documents.find((d) => d.id === 'note-b')!.links[0]), 'ok')
  assert.equal(pinnedVersionAvailable(block, 'note-a', 1), true)
})

test('ops saveVersion / restoreVersion / toggleTask / insertTask', () => {
  let block = seedTwoNotes()
  block = (applyDocumentOp(block, {
    type: 'documents.setText',
    id: 'note-a',
    text: '# A\n\n- [ ] Write chorus {due:2026-11-21} {priority:high}\n'
  }) as { block: ProjectDocumentsBlock }).block

  const tasks = extractTasks(block.bodies['note-a'].text)
  assert.equal(tasks.length, 1)
  assert.equal(tasks[0].due, '2026-11-21')
  assert.equal(tasks[0].priority, 'high')
  assert.equal(tasks[0].done, false)

  const toggled = applyDocumentOp(block, { type: 'documents.toggleTask', id: 'note-a', taskIndex: 0 })
  assert.ok(!('refused' in toggled))
  assert.equal(extractTasks(toggled.block.bodies['note-a'].text)[0].done, true)
  const undoToggle = applyDocumentOp(toggled.block, toggled.undo!)
  assert.ok(!('refused' in undoToggle))
  assert.equal(extractTasks(undoToggle.block.bodies['note-a'].text)[0].done, false)

  const inserted = applyDocumentOp(block, { type: 'documents.insertTask', id: 'note-a', title: 'Mix stems' })
  assert.ok(!('refused' in inserted))
  assert.ok(extractTasks(inserted.block.bodies['note-a'].text).some((t) => t.text === 'Mix stems'))

  const save = applyDocumentOp(block, { type: 'documents.saveVersion', id: 'note-a', at: 50 })
  assert.ok(!('refused' in save))
  assert.equal(save.block.set.documents.find((d) => d.id === 'note-a')!.version, 2)

  const afterEdit = applyDocumentOp(save.block, { type: 'documents.setText', id: 'note-a', text: 'changed' })
  assert.ok(!('refused' in afterEdit))
  const restore = applyDocumentOp(afterEdit.block, { type: 'documents.restoreVersion', id: 'note-a', version: 1, at: 60 })
  assert.ok(!('refused' in restore))
  assert.match(restore.block.bodies['note-a'].text, /Write chorus/)
})

test('toggleTaskInText and aggregateTasks stay profile-local', () => {
  const text = '- [ ] one\n- [x] two\n'
  const next = toggleTaskInText(text, 0)
  assert.equal(typeof next, 'string')
  assert.match(next as string, /- \[x\] one/)
  const withNew = insertTaskInText(text, 'three')
  assert.match(withNew, /- \[ \] three/)

  let block = seedTwoNotes()
  block = (applyDocumentOp(block, {
    type: 'documents.setText',
    id: 'note-a',
    text: '- [ ] Alpha task\n'
  }) as { block: ProjectDocumentsBlock }).block
  const all = aggregateTasks(block, 'p1')
  assert.equal(all.length, 1)
  assert.equal(all[0].documentId, 'note-a')
  assert.equal(aggregateTasks(block, 'p2').length, 0)
})
