import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { applyConform, scanOriginals, offlineFromAsset, type ConformDeps } from '../src/main/ingest/conform'
import { planConform } from '../src/shared/ingest/conform'
import type { Asset } from '../src/shared/library'

const sha = (s: string): string => createHash('sha256').update(s).digest('hex')
const deps: ConformDeps = {
  probe: async (f) => (f.endsWith('A001.mov') ? { reel: 'A001', tcStart: '01:00:00:00', fps: 25, duration: 10 } : { duration: 5 }),
  hash: async (f) => sha(path.basename(f))
}
const asset = (id: string, name: string, p: string, h?: string): Asset =>
  ({ id, kind: 'video', storage: { type: 'reference', path: p }, originalName: name, size: 1, mtimeMs: 0, sha256: h, folderId: null, favorite: false, tags: [], importedAt: '', prep: 'ready', version: 3, missing: true, duration: 10 }) as unknown as Asset

test('scan -> plan -> apply -> undo on a temp folder', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-conform-'))
  try {
    mkdirSync(path.join(dir, 'sub'))
    writeFileSync(path.join(dir, 'A001.mov'), 'a')
    writeFileSync(path.join(dir, 'sub', 'B002.mov'), 'b')
    writeFileSync(path.join(dir, 'notes.txt'), 'x')
    const cands = await scanOriginals(dir, deps)
    assert.deepEqual(cands.map((c) => c.name).sort(), ['A001.mov', 'B002.mov'])
    assert.equal(cands.find((c) => c.name === 'A001.mov')?.reel, 'A001')

    const hit = asset('1', 'A001_proxy.mov', 'D:/gone/A001_proxy.mov', sha('A001.mov'))
    const miss = asset('2', 'ZZZ.mov', 'D:/gone/ZZZ.mov')
    const plan = planConform([offlineFromAsset(hit), offlineFromAsset(miss)], cands)
    assert.equal(plan.counts.matched, 1)
    assert.equal(plan.counts.missing, 1)

    const applied = await applyConform([hit, miss], plan, cands)
    assert.deepEqual(applied.changed, ['1'])
    assert.equal((hit.storage as { path: string }).path, path.join(dir, 'A001.mov'))
    assert.equal(hit.version, 4)
    assert.equal(hit.missing, undefined)
    assert.equal(hit.prep, 'queued')
    assert.equal((miss.storage as { path: string }).path, 'D:/gone/ZZZ.mov')

    applied.undo()
    assert.equal((hit.storage as { path: string }).path, 'D:/gone/A001_proxy.mov')
    assert.equal(hit.version, 3)
    assert.equal(hit.missing, true)
    assert.equal(hit.prep, 'ready')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('apply is all-or-nothing when an original vanished', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-conform-'))
  try {
    writeFileSync(path.join(dir, 'A001.mov'), 'a')
    const cands = await scanOriginals(dir, deps)
    const a = asset('1', 'A001_p.mov', 'D:/x.mov', sha('A001.mov'))
    const plan = planConform([offlineFromAsset(a)], cands)
    rmSync(path.join(dir, 'A001.mov'))
    await assert.rejects(applyConform([a], plan, cands), /no longer on disk/)
    assert.equal((a.storage as { path: string }).path, 'D:/x.mov')
    assert.equal(a.version, 3)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
