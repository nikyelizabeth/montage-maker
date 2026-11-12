import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
// @ts-expect-error plain .mjs scripts (no declarations)
import { onlyDocsPlanningTests, coalesceDecision, QUIET_MS, MAX_SINCE_LAST_MS } from '../scripts/devbuild/coalesce.mjs'
// @ts-expect-error plain .mjs scripts (no declarations)
import { planVersion, nextMilestone, loadState, saveState, DEFAULT_NEXT_MILESTONE } from '../scripts/devbuild/version.mjs'
// @ts-expect-error plain .mjs scripts (no declarations)
import { headMatchesValidated, checkFfmpeg } from '../scripts/devbuild/checks.mjs'
// @ts-expect-error plain .mjs scripts (no declarations)
import { buildChangelogMarkdown } from '../scripts/devbuild/changelog.mjs'
// @ts-expect-error plain .mjs scripts (no declarations)
import { pruneOldDevReleases as pruneTags } from '../scripts/devbuild/publish.mjs'

test('onlyDocsPlanningTests skips non-product diffs', () => {
  assert.equal(onlyDocsPlanningTests(['planning/CODEX-TASK.md', 'docs/DEV-BUILDS.md', 'test/foo.test.ts']), true)
  assert.equal(onlyDocsPlanningTests(['src/shared/updates.ts', 'docs/x.md']), false)
  assert.equal(onlyDocsPlanningTests(['(no-prior)']), false)
})

test('coalesce: QUIET blocks; on-demand builds; 3h max builds', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-db-'))
  try {
    mkdirSync(path.join(root, 'planning'), { recursive: true })
    writeFileSync(path.join(root, 'planning', 'QUIET'), 'soak\n')
    assert.equal(coalesceDecision({ root, force: true }).action, 'blocked')
    rmSync(path.join(root, 'planning', 'QUIET'))
    writeFileSync(path.join(root, 'planning', 'DEVBUILD-NOW'), 'now\n')
    assert.equal(coalesceDecision({ root }).action, 'build')
    rmSync(path.join(root, 'planning', 'DEVBUILD-NOW'))
    const old = new Date(Date.now() - MAX_SINCE_LAST_MS - 1000).toISOString()
    assert.equal(coalesceDecision({ root, lastAt: old, lastSha: 'abc', force: false }).action, 'build')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('version plan uses next milestone and monotonic N', () => {
  assert.equal(DEFAULT_NEXT_MILESTONE, '1.6.9')
  const root = process.cwd()
  const m = nextMilestone(root, {})
  assert.match(m, /^\d+\.\d+\.\d+$/)
  const plan = planVersion(root, { MM_DEVBUILD_N: '42' })
  assert.equal(plan.n, 42)
  assert.match(plan.version, /-dev\.42\+/)
  assert.equal(plan.tag, 'dev-42')
})

test('state round-trip under temp root', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-db-state-'))
  try {
    mkdirSync(path.join(root, 'planning', 'logs', 'devbuild'), { recursive: true })
    saveState(root, {
      lastN: 3,
      lastVersion: '1.6.9-dev.3+aaaaaaa',
      lastSha: 'a'.repeat(40),
      lastAt: '2026-11-10T00:00:00.000Z'
    })
    const s = loadState(root)
    assert.equal(s.lastN, 3)
    assert.equal(s.lastVersion, '1.6.9-dev.3+aaaaaaa')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('validated sha match helper', () => {
  const full = 'abcdef0123456789abcdef0123456789abcdef01'
  assert.equal(headMatchesValidated(full, full), true)
  assert.equal(headMatchesValidated(full, full.slice(0, 10)), true)
  assert.equal(headMatchesValidated(full, 'deadbeef'), false)
  assert.equal(headMatchesValidated('', null), false)
})

test('changelog markdown buckets', () => {
  const md = buildChangelogMarkdown({
    n: 7,
    version: '1.6.9-dev.7+abc',
    sha: 'abc',
    subjects: ['feat: piano roll zoom', 'fix: meter contrast', 'docs: handoff'],
    flags: ['Labs: labs.isolatedDevProfile'],
    knownIssues: ['Main updateCheck feed wiring pending']
  })
  assert.match(md, /# CHANGELOG-dev-7/)
  assert.match(md, /piano roll/)
  assert.match(md, /meter contrast/)
  assert.match(md, /labs\.isolatedDevProfile/)
})

test('pruneOldDevReleases only removes old dev-N tags', () => {
  const deleted: string[] = []
  const removed = pruneTags({
    repo: 'x/y',
    keep: 2,
    currentN: 10,
    listFn: () => ['dev-10', 'dev-9', 'dev-8', 'v1.6.8', 'dev-7'],
    deleteFn: (t: string) => {
      deleted.push(t)
    }
  })
  assert.deepEqual(removed.sort(), ['dev-7', 'dev-8'].sort())
  assert.ok(!deleted.includes('v1.6.8'))
  assert.ok(!deleted.includes('dev-10'))
})

test('QUIET_MS and MAX constants', () => {
  assert.equal(QUIET_MS, 15 * 60 * 1000)
  assert.equal(MAX_SINCE_LAST_MS, 3 * 60 * 60 * 1000)
})

test('checkFfmpeg returns structured result (may fail if no self-build on this machine)', () => {
  const r = checkFfmpeg(process.cwd())
  assert.equal(typeof r.ok, 'boolean')
  assert.equal(typeof r.detail, 'string')
})
