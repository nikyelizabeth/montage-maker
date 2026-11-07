// PQ-2: a file written by the previous release (no writerVersion) opens and may be saved; a file from a newer
// format, or one that needs unknown features, is refused for saving (a simulated older reader), and is never altered.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newerFileReason, normalizeProject, PROJECT_VERSION, withRequires } from '../src/shared/montage/migrate'
import { scenePlans } from './sceneFixture'

test('a 1.6.6-style project (no writerVersion) opens and may be saved over', () => {
  const { project } = scenePlans({}, ['2x1'], 2)
  const old = JSON.parse(JSON.stringify(project)) as Record<string, unknown>
  delete old.writerVersion
  assert.equal(newerFileReason(old), null)
  const opened = normalizeProject(old)
  assert.equal(opened.arrangement.scenes.length, project.arrangement.scenes.length)
})

test('a newer-format or unknown-feature file is refused for saving and its bytes stay untouched', () => {
  const { project } = scenePlans({}, ['2x1'], 2)
  const future = { ...JSON.parse(JSON.stringify(project)), version: PROJECT_VERSION + 1, writerVersion: '9.9.9' }
  const before = JSON.stringify(future)
  assert.match(newerFileReason(future) ?? '', /newer version/)
  normalizeProject(future)
  newerFileReason(future)
  assert.equal(JSON.stringify(future), before) // reading never mutates the input
  const unknown = { ...withRequires(project), requires: ['hologram'] }
  assert.match(newerFileReason(unknown) ?? '', /hologram/)
})
