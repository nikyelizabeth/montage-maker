import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  MAINT_REPAIR_ACTIONS,
  authorizeRepair,
  buildMaintHealthSnapshot,
  countTableRowsAfterHeading,
  isOwnTempName,
  parseMaintReportMarkdown,
  planTempPrune
} from '../src/shared/maint'
import {
  executeMaintRepair,
  findLatestMaintReportFile,
  gatherMaintHealth,
  readMaintReportSummary,
  resolveMaintReportToOpen
} from '../src/main/maintHealth'
import { MAINTENANCE_CENTRE_MOUNTED } from '../src/shared/maint'

test('Maintenance centre is mounted in Preferences', () => {
  assert.equal(MAINTENANCE_CENTRE_MOUNTED, true)
})

test('every catalogue repair requires confirm; authorizeRepair refuses without it', () => {
  assert.ok(MAINT_REPAIR_ACTIONS.length >= 4)
  for (const a of MAINT_REPAIR_ACTIONS) {
    assert.equal(a.requiresConfirm, true)
    const denied = authorizeRepair(a.id, false)
    assert.equal(denied.ok, false)
    if (!denied.ok) assert.match(denied.error, /Confirm required/)
    const ok = authorizeRepair(a.id, true)
    assert.equal(ok.ok, true)
  }
  const unknown = authorizeRepair('delete-everything', true)
  assert.equal(unknown.ok, false)
})

test('parseMaintReportMarkdown reads sections from a sample MAINT report', () => {
  const md = `# MAINT report 2026-11-14

## Security
| Package | Severity | Fix |
|---|---|---|
| left-pad | high | left-pad@2 |

## Patch updates
| Package | From | To |
|---|---|---|
| a | 1.0.0 | 1.0.1 |

## Minor updates
_none_

## Major updates
| Package | From | To |
|---|---|---|
| b | 1.0.0 | 2.0.0 |

## Build / iteration metrics
typecheck WARN over budget
`
  assert.equal(countTableRowsAfterHeading(md, /##\s*Security\b/i), 1)
  assert.equal(countTableRowsAfterHeading(md, /##\s*Patch updates\b/i), 1)
  assert.equal(countTableRowsAfterHeading(md, /##\s*Minor updates\b/i), 0)
  assert.equal(countTableRowsAfterHeading(md, /##\s*Major updates\b/i), 1)
  const s = parseMaintReportMarkdown(md, '/tmp/MAINT-2026-11-14.md')
  assert.equal(s.recognized, true)
  assert.equal(s.date, '2026-11-14')
  assert.equal(s.securityRows, 1)
  assert.equal(s.patchRows, 1)
  assert.equal(s.minorRows, 0)
  assert.equal(s.majorRows, 1)
  assert.ok(s.metricWarnings >= 1)
  assert.match(s.excerpt, /MAINT report/)
})

test('isOwnTempName + planTempPrune never select foreign folders', () => {
  assert.equal(isOwnTempName('mm-qa-abc'), true)
  assert.equal(isOwnTempName('mm-h1'), false)
  assert.equal(isOwnTempName('mm-h1/run1'), true)
  assert.equal(isOwnTempName('chrome-cache'), false)
  assert.equal(isOwnTempName('mm-qa-'), false)

  const now = 1_000_000_000_000
  const { prune, kept } = planTempPrune(
    [
      { name: 'chrome-cache', isDir: true, newestMs: 0 },
      { name: 'mm-qa-old', isDir: true, newestMs: now - 49 * 3600 * 1000 },
      { name: 'mm-qa-new', isDir: true, newestMs: now - 1 * 3600 * 1000 },
      { name: 'mm-qa-live', isDir: true, newestMs: 0 }
    ],
    { now, isLive: (n) => n === 'mm-qa-live' }
  )
  assert.deepEqual(prune, ['mm-qa-old'])
  assert.deepEqual(
    kept.map((k) => k.name).sort(),
    ['mm-qa-live', 'mm-qa-new']
  )
})

test('executeMaintRepair refuses silent (unconfirmed) and never prunes foreign names', async () => {
  const removed: string[] = []
  const deps = {
    reportsDir: path.join(os.tmpdir(), 'mm-maint-none'),
    tempRoot: path.join(os.tmpdir(), 'mm-maint-temp'),
    listTempEntries: async () => [
      { name: 'evil-other-app', isDir: true, newestMs: 0 },
      { name: 'mm-qa-stale', isDir: true, newestMs: 0 }
    ],
    removeTempEntry: async (rel: string) => {
      removed.push(rel)
    },
    now: () => Date.now()
  }

  const silent = await executeMaintRepair(deps, 'prune-own-temp', false)
  assert.equal(silent.ok, false)
  assert.match(String(silent.error), /Confirm required/)
  assert.deepEqual(removed, [])

  const clearedSilent = await executeMaintRepair(deps, 'clear-proxies', false)
  assert.equal(clearedSilent.ok, false)
  assert.deepEqual(removed, [])

  const ok = await executeMaintRepair(deps, 'prune-own-temp', true)
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.pruned, ['mm-qa-stale'])
  assert.equal(removed.length, 1)
  assert.equal(removed[0], 'mm-qa-stale')
})

test('executeMaintRepair storage clear requires confirm and never offers backups', async () => {
  const cleared: string[] = []
  const deps = {
    reportsDir: '.',
    tempRoot: os.tmpdir(),
    clearStorage: async (kind: 'renderCache' | 'proxies' | 'thumbnails' | 'backups') => {
      cleared.push(kind)
      return { ok: true }
    }
  }
  assert.equal((await executeMaintRepair(deps, 'clear-render-cache', false)).ok, false)
  assert.deepEqual(cleared, [])
  assert.equal((await executeMaintRepair(deps, 'clear-render-cache', true)).ok, true)
  assert.deepEqual(cleared, ['renderCache'])
  assert.ok(!MAINT_REPAIR_ACTIONS.some((a) => a.storageKind === 'backups'))
})

test('findLatestMaintReportFile + gatherMaintHealth read the newest MAINT report', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-maint-reports-'))
  try {
    await writeFile(
      path.join(dir, 'MAINT-2026-11-10.md'),
      '# MAINT report 2026-11-10\n\n## Security\n_none_\n'
    )
    await writeFile(
      path.join(dir, 'MAINT-2026-11-14.md'),
      '# MAINT report 2026-11-14\n\n## Security\n| Package | Severity | Fix |\n|---|---|---|\n| x | low | n/a |\n\n## Patch updates\n_none_\n'
    )
    await writeFile(path.join(dir, 'notes.md'), '# not a maint report\n')
    const latest = await findLatestMaintReportFile(dir)
    assert.ok(latest)
    assert.match(latest!, /MAINT-2026-11-14\.md$/)
    const summary = await readMaintReportSummary(dir)
    assert.equal(summary?.date, '2026-11-14')
    assert.equal(summary?.securityRows, 1)

    const health = await gatherMaintHealth({
      reportsDir: dir,
      tempRoot: await mkdtemp(path.join(os.tmpdir(), 'mm-maint-empty-')),
      listTempEntries: async () => [],
      previousRun: () => null,
      storageInfo: async () => ({
        encrypted: false,
        usage: {
          renderCache: { bytes: 10, files: 1 },
          proxies: { bytes: 0, files: 0 },
          thumbnails: { bytes: 0, files: 0 },
          backups: { bytes: 0, files: 0 },
          work: { bytes: 0, files: 0 }
        }
      })
    })
    assert.equal(health.report?.date, '2026-11-14')
    assert.equal(health.storage?.renderCache.files, 1)
    assert.equal(health.previousRunUnclean, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('resolveMaintReportToOpen refuses escape and non-MAINT names', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-maint-open-'))
  try {
    const good = path.join(dir, 'MAINT-2026-11-14.md')
    await writeFile(good, '# MAINT report 2026-11-14\n')
    await writeFile(path.join(dir, 'notes.md'), 'x')
    const ok = await resolveMaintReportToOpen(dir, good)
    assert.equal(ok.ok, true)
    const badName = await resolveMaintReportToOpen(dir, path.join(dir, 'notes.md'))
    assert.equal(badName.ok, false)
    const escape = await resolveMaintReportToOpen(dir, path.join(dir, '..', 'outside.md'))
    assert.equal(escape.ok, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('buildMaintHealthSnapshot + disk prune only deletes allowlisted folders under temp', async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'mm-maint-prune-'))
  try {
    const stale = path.join(tempRoot, 'mm-qa-gone')
    const foreign = path.join(tempRoot, 'not-ours')
    await mkdir(stale)
    await mkdir(foreign)
    await writeFile(path.join(stale, 'x.txt'), 'x')
    await writeFile(path.join(foreign, 'y.txt'), 'y')
    // Make stale old via utimes through writing then we force newestMs via listTempEntries
    const snap = buildMaintHealthSnapshot({
      report: parseMaintReportMarkdown('# MAINT report 2026-01-01\n'),
      reportsHint: 'hint'
    })
    assert.equal(snap.report?.date, '2026-01-01')

    const res = await executeMaintRepair(
      {
        reportsDir: path.join(tempRoot, 'none'),
        tempRoot,
        listTempEntries: async () => [
          { name: 'mm-qa-gone', isDir: true, newestMs: 0 },
          { name: 'not-ours', isDir: true, newestMs: 0 }
        ]
      },
      'prune-own-temp',
      true
    )
    assert.equal(res.ok, true)
    assert.deepEqual(res.pruned, ['mm-qa-gone'])
    await assert.rejects(() => readFile(path.join(stale, 'x.txt')))
    assert.equal(await readFile(path.join(foreign, 'y.txt'), 'utf8'), 'y')
  } finally {
    await rm(tempRoot, { recursive: true, force: true })
  }
})
