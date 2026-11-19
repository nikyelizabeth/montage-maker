import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withEstimate } from '../src/shared/exportGoals'
import { estimateSizesText, versionRows, type BatchEstimate, type DeliverableVariant } from '../src/shared/estimate'
import {
  cleanVersions,
  exportSuffixes,
  variantProblem,
  versionsProblem,
  VERSION_720P,
  VERSION_SQUARE,
  VERSION_VERTICAL,
  type ExportRequest
} from '../src/shared/exportFormats'
import { batchDoneFiles, batchOutputs, batchPendingFiles, versionsBatch, versionsResume, type RenderBatch } from '../src/shared/jobs'
import type { Project } from '../src/shared/types'

/**
 * UX-export-several-versions (3514nbb) cp1 + cp2: an export request with versions -> the job's one batch with its version
 * files -> outputs, resume and refusal; and the estimate's one row per version (shared vs low-memory reason).
 * main/jobs.ts and render.ts can't be loaded by this runner: their version handling calls exactly these helpers.
 */

const project = (scenes: number, batchCount = 1): Pick<Project, 'arrangement' | 'render'> =>
  ({ arrangement: { scenes: Array.from({ length: scenes }, (_, i) => ({ id: `s${i}` })) }, render: { batchCount } }) as unknown as Pick<Project, 'arrangement' | 'render'>

const full = (versions?: DeliverableVariant[]): ExportRequest => ({ scope: 'full', name: 'Trip', collision: 'number', ...(versions ? { versions } : {}) })

test('target names: main name, then " (720p)", " (vertical)" and " (square)"', () => {
  assert.deepEqual(exportSuffixes(full([VERSION_720P, VERSION_VERTICAL, VERSION_SQUARE]), 1), ['', ' (720p)', ' (vertical)', ' (square)'])
  assert.deepEqual(exportSuffixes(full(), 1), [''], 'no versions: today')
  const b = versionsBatch(
    ['C:\\out\\Trip.mp4', 'C:\\out\\Trip (720p).mp4', 'C:\\out\\Trip (vertical).mp4', 'C:\\out\\Trip (square).mp4'],
    [VERSION_720P, VERSION_VERTICAL, VERSION_SQUARE]
  )
  assert.equal(b.out, 'C:\\out\\Trip.mp4')
  assert.deepEqual(
    b.versions.map((v) => [v.out, v.variant.kind, v.status]),
    [
      ['C:\\out\\Trip (720p).mp4', 'scale', 'pending'],
      ['C:\\out\\Trip (vertical).mp4', 'vertical', 'pending'],
      ['C:\\out\\Trip (square).mp4', 'square', 'pending']
    ]
  )
  assert.throws(() => versionsBatch(['a.mp4'], [VERSION_720P]), /own file name/)
})

test('refused with a plain reason: multi-scene, several videos, ranges, parts, panels, pointless sizes', () => {
  assert.equal(versionsProblem(project(1), { scope: 'full' }), null)
  assert.match(versionsProblem(project(3), { scope: 'full' })!, /one layout/)
  assert.match(versionsProblem(project(1, 2), { scope: 'full' })!, /one video/)
  assert.match(versionsProblem(project(1), { scope: 'range', split: { mode: 'equal', count: 4, over: 'all' } })!, /whole montage/)
  assert.match(versionsProblem(project(1), { scope: 'panels' })!, /whole montage/)
  assert.equal(variantProblem(VERSION_720P, 1920, 1080), null)
  assert.match(variantProblem(VERSION_720P, 1280, 720)!, /already 720/)
  assert.equal(variantProblem(VERSION_VERTICAL, 1920, 1080), null)
  assert.match(variantProblem(VERSION_VERTICAL, 1080, 1920)!, /already vertical/)
  assert.equal(variantProblem(VERSION_SQUARE, 1920, 1080), null)
  assert.match(variantProblem(VERSION_SQUARE, 1080, 1080)!, /already square/)
})

test('versions from outside are cleaned: known kinds only, no main, no repeats', () => {
  assert.deepEqual(
    cleanVersions([
      { kind: 'scale', height: 720 },
      { kind: 'scale', height: 720 },
      { kind: 'vertical' },
      { kind: 'square' },
      { kind: 'main' },
      { kind: 'scale', height: 9.5 },
      { kind: 'x' }
    ]),
    [{ kind: 'scale', height: 720 }, { kind: 'vertical' }, { kind: 'square' }]
  )
  assert.equal(cleanVersions([]), undefined)
  assert.equal(cleanVersions('nope'), undefined)
})

test('outputs: done files count main and versions one by one; pending files are the rest', () => {
  const b: RenderBatch = { ...versionsBatch(['m.mp4', 'm (720p).mp4', 'm (vertical).mp4'], [VERSION_720P, VERSION_VERTICAL]), status: 'pending' }
  assert.deepEqual(batchOutputs(b), ['m.mp4', 'm (720p).mp4', 'm (vertical).mp4'])
  assert.deepEqual(batchDoneFiles(b), [])
  assert.deepEqual(batchPendingFiles(b), ['m.mp4', 'm (720p).mp4', 'm (vertical).mp4'])
  b.mainDone = true
  b.versions![0].status = 'done'
  assert.deepEqual(batchDoneFiles(b), ['m.mp4', 'm (720p).mp4'])
  assert.deepEqual(batchPendingFiles(b), ['m (vertical).mp4'])
  b.status = 'done'
  assert.deepEqual(batchDoneFiles(b), ['m.mp4', 'm (720p).mp4', 'm (vertical).mp4'])
  assert.deepEqual(batchPendingFiles(b), [])
  // A batch without versions behaves as before.
  assert.deepEqual(batchDoneFiles({ out: 'x.mp4', status: 'pending' }), [])
  assert.deepEqual(batchDoneFiles({ out: 'x.mp4', status: 'done' }), ['x.mp4'])
})

test('resume: only the unfinished versions, the finished main file is skipped', () => {
  const b: RenderBatch = { ...versionsBatch(['m.mp4', 'a.mp4', 'v.mp4'], [VERSION_720P, VERSION_VERTICAL]), status: 'pending' }
  let r = versionsResume(b)
  assert.equal(r.skipMain, false, 'fresh: the main file is made')
  assert.equal(r.left.length, 2)
  b.mainDone = true
  b.versions![0].status = 'done'
  r = versionsResume(b)
  assert.equal(r.skipMain, true)
  assert.deepEqual(r.left.map((v) => v.out), ['v.mp4'])
  assert.equal(r.finished, false)
  b.versions![1].status = 'done'
  r = versionsResume(b)
  assert.equal(r.finished, true, 'stopped after the last version was named: nothing left')
  assert.equal(r.skipMain, false)
  assert.equal(versionsResume({}).finished, false, 'no versions: today')
})

const mainRow: BatchEstimate = {
  label: 'Video',
  time: { low: 8, mid: 10, high: 14 },
  stages: [],
  size: { low: 90e6, mid: 100e6, high: 120e6, kind: 'content', basis: 'rough', videoBytes: { low: 80e6, mid: 90e6, high: 110e6 }, audioBytes: 10e6 },
  segments: { total: 4, cached: 0, shared: 0, fresh: 4 },
  composites: { total: 0, cached: 0 },
  strategy: 'full',
  reason: 'The picture is new or changed, so the video is rendered.'
}

test('estimate: one row per version; made together with enough memory, one after another without', () => {
  const together = versionRows(mainRow, [VERSION_720P, VERSION_VERTICAL], 1920, 1080, 16000, false)
  assert.deepEqual(together.rows.map((r) => r.label), ['720p copy', 'Vertical 9:16'])
  assert.ok(together.rows.every((r) => r.strategy === 'shared' && r.reason === '3 versions are made from one pass over the panels.'))
  assert.equal(together.main.strategy, 'shared', 'the main file is made in the same pass')
  // 720p: 1280x720 of 1920x1080 = 4/9 of the pixels; the sound stays.
  assert.equal(Math.round(together.rows[0].size.videoBytes.mid), Math.round(90e6 * (4 / 9)))
  assert.equal(Math.round(together.rows[0].size.mid), Math.round(90e6 * (4 / 9) + 10e6))
  assert.ok(together.rows[0].time.mid < mainRow.time.mid, 'one more encoder costs less than the main file')

  const low = versionRows(mainRow, [VERSION_720P, VERSION_VERTICAL], 1920, 1080, 1000, false)
  assert.ok(low.rows.every((r) => r.strategy === 'full' && /one after another: there is not enough free memory/.test(r.reason)))
  assert.equal(low.main, mainRow, 'the main file keeps its own plan')

  const gpu = versionRows(mainRow, [VERSION_720P], 1920, 1080, 16000, true)
  assert.match(gpu.rows[0].reason, /graphics card encoder makes one version at a time/)
  assert.equal(versionRows(mainRow, [], 1920, 1080, 16000, false).rows.length, 0)
})

test('estimate "Video length" names every file size once, not 1920×1080 for all (3514nbb1a)', () => {
  const { main, rows } = versionRows(mainRow, [VERSION_720P, VERSION_VERTICAL], 1920, 1080, 16000, false)
  assert.equal(estimateSizesText({ W: 1920, H: 1080, batches: [main, ...rows] }), '1920×1080, 1280×720, 608×1080')
  assert.equal(estimateSizesText({ W: 1920, H: 1080, batches: [mainRow] }), '1920×1080', 'one file: its size')
  assert.equal(estimateSizesText({ W: 1920, H: 1080, batches: [mainRow, mainRow] }), '1920×1080', 'several same-size files: once')
})

test('summary line names the estimate encoder, not its own guess (3514nbb1a)', () => {
  const line = 'MP4 · H.264 + AAC · 1920×1080 · 30 fps · graphics card'
  assert.equal(withEstimate(line, { size: '≈ 3.1 MB for 3 files', time: '2–6 s', encoder: 'CPU (x264)' }), 'MP4 · H.264 + AAC · 1920×1080 · 30 fps · ≈ 3.1 MB for 3 files · 2–6 s · CPU (x264)')
  assert.equal(withEstimate(line, { size: '≈ 3 MB', time: '2 s' }), 'MP4 · H.264 + AAC · 1920×1080 · 30 fps · ≈ 3 MB · 2 s · graphics card', 'no estimate encoder: the line keeps its own')
})
