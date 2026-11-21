import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyDocumentOp } from '../src/shared/documents/ops'
import {
  DOCUMENTS_FEATURE,
  documentsFeatureUsed,
  emptyProjectDocuments,
  loadProjectDocuments,
  validateProjectDocuments
} from '../src/shared/documents/projectDocuments'
import {
  applyRecoveryDraft,
  discardRecoveryDraft,
  recoveryOffers,
  upsertRecoveryDraft
} from '../src/shared/documents/recovery'
import { assertSafeAttachments, findInText, replaceInText } from '../src/shared/documents/textDocument'
import { safeViewerFor } from '../src/shared/documents/viewers'
import { openTab, reconcileTabs, treeFromBlock, emptyWorkspaceState } from '../src/shared/documents/workspace'
import { showDocumentsHeaderCreate } from '../src/shared/emptyStates'
import { adoptNotesAsDocumentBody, textBodyToNotes } from '../src/shared/montage/notes'
import { DOCUMENT_KINDS } from '../src/shared/documents/model'

const legacy = { id: 'proj', name: 'Demo', profileId: 'p1' }

test('text-document is a known DocumentKind', () => {
  assert.ok(DOCUMENT_KINDS.includes('text-document'))
})

test('legacy projects load an empty documents block without write', () => {
  const r = loadProjectDocuments(undefined, legacy)
  assert.equal(r.migrated, true)
  assert.equal(Object.keys(r.block.bodies).length, 0)
  assert.equal(documentsFeatureUsed(r.block), false)
  assert.equal(DOCUMENTS_FEATURE, 'documents-workspace')
})

test('create / edit / find-replace / delete text documents with undo ops', () => {
  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'doc1',
    name: 'Notes',
    format: 'markdown',
    profileId: 'p1'
  })
  assert.ok(!('refused' in created))
  block = created.block
  assert.equal(block.set.documents[0].kind, 'text-document')
  assert.equal(documentsFeatureUsed(block), true)

  const edited = applyDocumentOp(block, { type: 'documents.setText', id: 'doc1', text: 'Hello world\nHello again' })
  assert.ok(!('refused' in edited))
  block = edited.block
  assert.equal(findInText(block.bodies.doc1.text, 'hello').length, 2)

  const replaced = applyDocumentOp(block, { type: 'documents.replace', id: 'doc1', query: 'Hello', replacement: 'Hi' })
  assert.ok(!('refused' in replaced))
  block = replaced.block
  assert.equal(block.bodies.doc1.text, 'Hi world\nHi again')

  const undone = applyDocumentOp(block, replaced.undo!)
  assert.ok(!('refused' in undone))
  assert.equal(undone.block.bodies.doc1.text, 'Hello world\nHello again')

  const del = applyDocumentOp(undone.block, { type: 'documents.delete', id: 'doc1' })
  assert.ok(!('refused' in del))
  assert.equal(del.block.set.documents.length, 0)
  const restored = applyDocumentOp(del.block, del.undo!)
  assert.ok(!('refused' in restored))
  assert.equal(restored.block.bodies.doc1.text, 'Hello world\nHello again')
})

test('recovery draft offers apply and discard', () => {
  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.create',
    id: 'd',
    name: 'A',
    format: 'txt',
    profileId: 'p1',
    initialText: 'saved'
  })
  assert.ok(!('refused' in created))
  block = created.block
  block = upsertRecoveryDraft(block, 'd', { format: 'txt', text: 'draft text' }, 1000)
  assert.equal(recoveryOffers(block).length, 1)
  const applied = applyRecoveryDraft(block, 'd')
  assert.ok(!('refused' in applied))
  assert.equal(applied.bodies.d.text, 'draft text')
  assert.equal(recoveryOffers(applied).length, 0)

  block = upsertRecoveryDraft(applied, 'd', { format: 'txt', text: 'other' }, 2000)
  block = discardRecoveryDraft(block, 'd')
  assert.equal(recoveryOffers(block).length, 0)
})

test('protected attachments must be sealed hashes', () => {
  const bad = assertSafeAttachments(
    { format: 'txt', text: '', attachments: [{ id: 'a1', name: 'x.bin', sealedHash: 'not-a-hash' }] },
    true
  )
  assert.equal('refused' in bad, true)
  const good = assertSafeAttachments(
    {
      format: 'txt',
      text: '',
      attachments: [{ id: 'a1', name: 'x.bin', sealedHash: 'a'.repeat(64) }]
    },
    true
  )
  assert.deepEqual(good, { ok: true })
})

test('safe viewer: text edits when writable; studio kinds unsupported', () => {
  assert.equal(safeViewerFor({ kind: 'text-document', format: 'markdown', readOnlyProject: false }).mode, 'edit-text')
  assert.equal(safeViewerFor({ kind: 'text-document', format: 'txt', readOnlyProject: true }).mode, 'view-text')
  assert.equal(safeViewerFor({ kind: 'video-timeline', readOnlyProject: false }).mode, 'unsupported')
})

test('header create row hidden while documents tree empty', () => {
  assert.equal(showDocumentsHeaderCreate(0), false)
  assert.equal(showDocumentsHeaderCreate(1), true)
  assert.equal(showDocumentsHeaderCreate(3), true)
})

test('workspace tree and tabs stay reconciled', () => {
  let block = emptyProjectDocuments(legacy)
  const c = applyDocumentOp(block, {
    type: 'documents.create',
    id: 't1',
    name: 'One',
    format: 'txt',
    profileId: 'p1'
  })
  assert.ok(!('refused' in c))
  block = c.block
  assert.equal(treeFromBlock(block).length, 1)
  let ws = openTab(emptyWorkspaceState(), 't1')
  const del = applyDocumentOp(block, { type: 'documents.delete', id: 't1' })
  assert.ok(!('refused' in del))
  ws = reconcileTabs(ws, del.block)
  assert.equal(ws.tabs.length, 0)
  assert.equal(ws.activeId, null)
})

test('notes bridge adopts and mirrors without a second store', () => {
  const body = adoptNotesAsDocumentBody('Line one\r\nLine two')
  assert.equal(body.format, 'markdown')
  assert.equal(body.text, 'Line one\nLine two')
  assert.equal(textBodyToNotes(body), 'Line one\nLine two')
})

test('replaceInText respects cap and empty query', () => {
  assert.deepEqual(replaceInText('abc', '', 'x'), { text: 'abc', count: 0 })
  const r = replaceInText('aaa', 'a', 'bb')
  assert.equal(r.count, 3)
  assert.equal(r.text, 'bbbbbb')
})

test('stored block with text-document validates; orphan body is reported', () => {
  const raw = {
    formatVersion: 1,
    set: {
      formatVersion: 1,
      documents: [
        {
          id: 't',
          kind: 'text-document',
          name: 'T',
          version: 1,
          contentHash: 'h',
          profileId: 'p1',
          links: []
        }
      ],
      frozen: []
    },
    bodies: { t: { format: 'txt', text: 'hi' }, orphan: { format: 'txt', text: 'x' } }
  }
  const r = loadProjectDocuments(raw, legacy)
  assert.ok(r.issues.some((i) => i.code === 'orphan-body'))
  assert.deepEqual(validateProjectDocuments(r.block).filter((i) => i.code === 'orphan-body').map((i) => i.detail), ['orphan'])
})
