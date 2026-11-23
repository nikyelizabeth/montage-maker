import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PathGrants } from '../src/main/ingest/grants'
import { ejectAfterVerify } from '../src/main/ingest/eject'
import { scanOriginals, type ConformDeps } from '../src/main/ingest/conform'
import { skippedNote } from '../src/shared/ingest/conform'
import type { OffloadReport } from '../src/shared/ingest/types'

test('ingest:run paths must come from a pick (forged paths refused)', () => {
  const g = new PathGrants()
  assert.ok(g.check({ source: 'E:\\card', destinations: [] }), 'nothing picked yet')
  g.grantSource('E:\\card')
  g.grantDestination('D:\\backup')
  assert.equal(g.check({ source: 'E:\\card', destinations: ['D:\\backup'] }), null)
  assert.ok(g.check({ source: 'C:\\Users\\victim', destinations: ['D:\\backup'] }), 'forged source')
  assert.ok(g.check({ source: 'E:\\card', destinations: ['C:\\Windows\\Temp'] }), 'forged destination')
  assert.ok(g.check({ source: 'E:\\card', destinations: ['D:\\backup', 7] }), 'non-string destination')
  assert.ok(g.check({ source: 42, destinations: [] }), 'non-string source')
  g.clear()
  assert.ok(g.check({ source: 'E:\\card', destinations: ['D:\\backup'] }))
})

const verified = (): OffloadReport => {
  const files = [{ rel: 'a.mov', bytes: 1, sha256: 'x', results: [{ dest: 'D:/b', state: 'verified' }] }]
  return {
    version: 1, source: 'C:\\', destinations: ['D:/b'], startedAt: '', finishedAt: '', organise: 'none', camera: null, cancelled: false,
    files, totals: { files: 1, bytes: 1, verified: 1, failed: 0, cancelled: 0 }, allVerified: true, sourceUntouched: true
  } as unknown as OffloadReport
}

test('eject refuses a fixed (non-removable) drive and never calls the ejector', async () => {
  let called = false
  const r = await ejectAfterVerify(verified(), async () => ((called = true), { ok: true }), async () => false)
  assert.equal(r.ok, false)
  assert.match(r.error ?? '', /removable/)
  assert.equal(called, false)
  assert.equal((await ejectAfterVerify(verified(), async () => ({ ok: true }), async () => true)).ok, true)
})

test('conform scan counts unreadable folders and the note says so', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-conform-skip-'))
  rmSync(dir, { recursive: true, force: true })
  const stats = { skippedFolders: 0 }
  const deps: ConformDeps = { probe: async () => null as never, hash: async () => 'h' }
  assert.deepEqual(await scanOriginals(dir, deps, undefined, undefined, stats), [])
  assert.equal(stats.skippedFolders, 1)
  assert.match(skippedNote(1), /1 folder was skipped/)
  assert.match(skippedNote(3), /3 folders were skipped/)
  assert.equal(skippedNote(0), '')
})
