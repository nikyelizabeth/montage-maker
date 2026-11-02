import { test } from 'node:test'
import assert from 'node:assert/strict'
import { archiveView, BULK_REFUSAL, bulkTargets, deleteSummary, finishedInList, formatBytes, planOutputDeletion, setArchived, type CleanupJob } from '../src/shared/jobCleanup'
import type { JobStatus } from '../src/shared/jobs'

test('archive state: only ended jobs are archived, restoring clears it, nothing changes twice', () => {
  for (const status of ['running', 'queued', 'paused'] as JobStatus[]) {
    const j: { status: JobStatus; archivedAt?: number } = { status }
    assert.equal(setArchived(j, true, 5), false, status)
    assert.equal(j.archivedAt, undefined)
  }
  for (const status of ['done', 'failed', 'cancelled'] as JobStatus[]) {
    const j: { status: JobStatus; archivedAt?: number } = { status }
    assert.equal(setArchived(j, true, 5), true, status)
    assert.equal(j.archivedAt, 5)
    assert.equal(setArchived(j, true, 9), false, 'already archived keeps its date')
    assert.equal(j.archivedAt, 5)
    assert.equal(setArchived(j, false), true)
    assert.ok(!('archivedAt' in j))
    assert.equal(setArchived(j, false), false)
  }
})

test('bulk selection: each action takes only the jobs it applies to and says why for the rest', () => {
  const jobs: CleanupJob[] = [
    { id: 'run', status: 'running' },
    { id: 'wait', status: 'queued' },
    { id: 'pause', status: 'paused' },
    { id: 'done', status: 'done' },
    { id: 'fail', status: 'failed' },
    { id: 'arch', status: 'cancelled', archivedAt: 1 },
    { id: 'lock', status: 'done', projectLocked: true }
  ]
  const all = [...jobs.map((j) => j.id), 'gone', 'done']
  const a = bulkTargets(jobs, all, 'archive')
  assert.deepEqual(a.ok, ['done', 'fail', 'lock'])
  assert.deepEqual(a.skipped, [
    { id: 'run', reason: BULK_REFUSAL.active },
    { id: 'wait', reason: BULK_REFUSAL.active },
    { id: 'pause', reason: BULK_REFUSAL.active },
    { id: 'arch', reason: BULK_REFUSAL.archived }
  ])
  assert.deepEqual(bulkTargets(jobs, all, 'restore').ok, ['arch'])
  assert.deepEqual(bulkTargets(jobs, all, 'remove').ok, ['done', 'fail', 'arch', 'lock'])
  const d = bulkTargets(jobs, all, 'deleteOutputs')
  assert.deepEqual(d.ok, ['done', 'fail', 'arch'])
  assert.ok(d.skipped.some((s) => s.id === 'lock' && s.reason === BULK_REFUSAL.locked))
  assert.deepEqual(finishedInList(jobs), ['done', 'fail', 'lock'])
})

test('archive view: searches titles by words and sorts by when the job ended', () => {
  const jobs = [
    { id: 'a', title: 'Montage video', createdAt: 1, finishedAt: 10, archivedAt: 20 },
    { id: 'b', title: 'Split / Trim · beach.mp4 · copied', createdAt: 2, finishedAt: 30, archivedAt: 31 },
    { id: 'c', title: 'Montage · 2 parts', createdAt: 3, archivedAt: 40 },
    { id: 'd', title: 'Montage video', createdAt: 4, finishedAt: 50 }
  ]
  assert.deepEqual(archiveView(jobs, '', 'newest').map((j) => j.id), ['b', 'a', 'c'])
  assert.deepEqual(archiveView(jobs, '', 'oldest').map((j) => j.id), ['c', 'a', 'b'])
  assert.deepEqual(archiveView(jobs, '  MONTAGE ', 'newest').map((j) => j.id), ['a', 'c'])
  assert.deepEqual(archiveView(jobs, 'copied beach', 'newest').map((j) => j.id), ['b'])
  assert.deepEqual(archiveView(jobs, 'zzz', 'newest'), [])
})

test('delete plan: existing files to the Recycle Bin, missing ones skipped, Library items through the Library', () => {
  const plan = planOutputDeletion(
    [
      // A plain output, and the same file listed by a second job.
      { jobId: 'j1', file: 'C:\\out\\a.mp4', size: 100, expected: true, asset: null },
      { jobId: 'j2', file: 'c:/OUT/a.mp4', size: 100, expected: true, asset: null },
      // Gone from the folder: skipped and reported.
      { jobId: 'j1', file: 'C:\\out\\b.mp4', size: null, expected: true, asset: null },
      // Kept file that is also a Library reference: out of the Library first, then to the Recycle Bin.
      { jobId: 'j2', file: 'C:\\out\\c.mp4', size: 50, expected: true, asset: 'asset-c' },
      // Made only for the Library (no file left): only the Library item, not reported missing.
      { jobId: 'j3', file: 'C:\\tmp\\d.mp4', size: null, expected: false, asset: 'asset-d' },
      // Its Library item already removed and no file: missing.
      { jobId: 'j3', file: 'C:\\tmp\\e.mp4', size: null, expected: false, asset: null },
      // Library item in a locked folder: left there; the kept plain file still goes.
      { jobId: 'j4', file: 'C:\\out\\f.mp4', size: 7, expected: true, asset: 'locked' }
    ],
    [{ jobId: 'j5', reason: BULK_REFUSAL.locked }]
  )
  assert.deepEqual(plan.files.map((f) => f.path), ['C:\\out\\a.mp4', 'C:\\out\\c.mp4', 'C:\\out\\f.mp4'])
  assert.equal(plan.bytes, 157)
  assert.deepEqual(plan.library, [
    { jobId: 'j2', assetId: 'asset-c', file: 'C:\\out\\c.mp4' },
    { jobId: 'j3', assetId: 'asset-d', file: 'C:\\tmp\\d.mp4' }
  ])
  assert.deepEqual(plan.missing.map((m) => m.path), ['C:\\out\\b.mp4', 'C:\\tmp\\e.mp4'])
  assert.deepEqual(plan.lockedLibrary, [{ jobId: 'j4', file: 'C:\\out\\f.mp4' }])
  assert.deepEqual(plan.blocked, [{ jobId: 'j5', reason: BULK_REFUSAL.locked }])
  assert.equal(planOutputDeletion([]).files.length, 0)
})

test('delete summary and sizes read plainly', () => {
  const r = { trashed: 2, deleted: 0, library: 1, missing: 1, lockedLibrary: 0, blocked: 0, noRecycleBin: [], errors: [] }
  assert.equal(deleteSummary(r), '2 files moved to the Recycle Bin · 1 item removed from the Library · 1 file already gone (skipped).')
  assert.equal(deleteSummary({ ...r, trashed: 0, library: 0, missing: 0 }), 'Nothing to delete.')
  assert.match(deleteSummary({ ...r, noRecycleBin: ['x'] }), /not deleted: the Recycle Bin isn’t available/)
  assert.equal(formatBytes(512), '512 B')
  assert.equal(formatBytes(1536), '1.5 KB')
  assert.equal(formatBytes(250 * 1024 * 1024), '250 MB')
})
