import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CRITICAL_FREE } from '../src/shared/estimate'
import {
  batchRunLabel,
  cpuRetryEtaNote,
  laterScaleFromEta,
  lockedProtectedInputsMessage,
  projectMarkingBadOverlays,
  renderJobWasResumed,
  spacePauseErrorMessage,
  spacePauseIsSafe,
  unexpectedInputsMessage
} from '../src/main/jobsComplexityHelpers'

test('lockedProtectedInputsMessage singular vs plural wording', () => {
  assert.match(lockedProtectedInputsMessage(1), /1 protected item can’t be read: its folder is locked/)
  assert.match(lockedProtectedInputsMessage(2), /2 protected items can’t be read: their folder is locked/)
  assert.match(lockedProtectedInputsMessage(2), /they were removed/)
  assert.match(lockedProtectedInputsMessage(1), /it was removed/)
})

test('unexpectedInputsMessage singular vs plural', () => {
  assert.equal(
    unexpectedInputsMessage(1, 'clip.mp4'),
    '1 input file is missing or unreadable (e.g. clip.mp4). Open the render dialog to skip or relink them.'
  )
  assert.equal(
    unexpectedInputsMessage(3, 'a.mp4'),
    '3 input files are missing or unreadable (e.g. a.mp4). Open the render dialog to skip or relink them.'
  )
})

test('projectMarkingBadOverlays marks only bad overlay paths', () => {
  const project = {
    layerMedia: [
      { path: 'C:\\good.png', missing: false },
      { path: 'C:\\bad.png', missing: false }
    ]
  } as never as { layerMedia: { path: string; missing?: boolean }[] }
  const same = projectMarkingBadOverlays(project as never, new Set(['C:\\other.png']))
  assert.equal(same, project)
  const marked = projectMarkingBadOverlays(project as never, new Set(['C:\\bad.png'])) as typeof project
  assert.notEqual(marked, project)
  assert.equal(marked.layerMedia![0].missing, false)
  assert.equal(marked.layerMedia![1].missing, true)
  assert.equal(project.layerMedia![1].missing, false)
})

test('renderJobWasResumed detects finished batches and stale startedAt', () => {
  const begun = 10_000
  assert.equal(renderJobWasResumed([{ status: 'pending' }], undefined, begun), false)
  assert.equal(renderJobWasResumed([{ status: 'done' }], undefined, begun), true)
  assert.equal(renderJobWasResumed([{ status: 'pending' }], begun - 500, begun), false)
  assert.equal(renderJobWasResumed([{ status: 'pending' }], begun - 1500, begun), true)
})

test('batchRunLabel panel vs video', () => {
  assert.equal(batchRunLabel({ panel: { panel: 0 }, index: 0 }), 'Panel 1')
  assert.equal(batchRunLabel({ index: 2 }), 'Video 3')
})

test('spacePauseIsSafe matches privateDir / phase / free gates', () => {
  assert.equal(spacePauseIsSafe(undefined, undefined, CRITICAL_FREE), true)
  assert.equal(spacePauseIsSafe(undefined, 'prepare', CRITICAL_FREE), true)
  assert.equal(spacePauseIsSafe(undefined, 'compose', CRITICAL_FREE), false)
  assert.equal(spacePauseIsSafe(undefined, 'prepare', CRITICAL_FREE / 2 - 1), false)
  assert.equal(spacePauseIsSafe('C:\\private', 'prepare', CRITICAL_FREE), false)
})

test('spacePauseErrorMessage private vs safe vs mid-encode', () => {
  assert.match(spacePauseErrorMessage({ privateDir: 'p', safe: false, drive: 'C:', freeMb: 12 }), /protected content were removed/)
  assert.match(spacePauseErrorMessage({ privateDir: undefined, safe: true, drive: 'D:', freeMb: 9 }), /^Paused: D:/)
  assert.match(spacePauseErrorMessage({ privateDir: undefined, safe: false, drive: 'E:', freeMb: 3 }), /unfinished video was removed/)
})

test('laterScaleFromEta clamps and ignores non-positive old totals', () => {
  assert.equal(laterScaleFromEta(0, 10), 1)
  assert.equal(laterScaleFromEta(100, 200), 2)
  assert.equal(laterScaleFromEta(100, 2000), 10)
  assert.equal(laterScaleFromEta(100, 10), 0.5)
})

test('cpuRetryEtaNote segments vs final', () => {
  assert.match(cpuRetryEtaNote('segments', 'NVENC'), /prepares the clips/)
  assert.match(cpuRetryEtaNote('compose', 'QSV'), /does the final encode/)
})
