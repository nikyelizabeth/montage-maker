import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parsePackManifest, PACK_CAPS, createPackIndexer, readPackManifest, type PackDone } from '../src/main/library/samplePacks'

function packDir(text: string): string {
  const d = mkdtempSync(path.join(tmpdir(), 'mm-pack-'))
  writeFileSync(path.join(d, 'pack.json'), text)
  return d
}
const sig = new AbortController().signal

function indexer(folder: string | null, excluded: string[] = []): { ix: ReturnType<typeof createPackIndexer>; got: Promise<PackDone> } {
  let res!: (d: PackDone) => void
  const got = new Promise<PackDone>((r) => { res = r })
  return { ix: createPackIndexer({ pick: async () => folder, excluded: () => excluded, send: (_id, d) => res(d) }), got }
}

const m = (o: unknown): string => JSON.stringify(o)
const ok = { name: 'Drums', licence: 'CC0', files: [{ path: 'kick.wav', size: 100 }, { path: 'sub/snare.wav', size: 50 }] }

test('valid manifest', () => {
  const r = parsePackManifest(m(ok))
  assert.deepEqual(r, { ok: true, index: { name: 'Drums', fileCount: 2, totalBytes: 150, licence: 'CC0' } })
})

test('missing or blank licence gives null, never guessed', () => {
  for (const l of [undefined, null, '  ']) {
    const r = parsePackManifest(m({ ...ok, licence: l }))
    assert.ok(r.ok && r.index.licence === null)
  }
})

test('malformed and over-cap manifests are refused', () => {
  const reason = (s: string, n?: number): unknown => { const r = parsePackManifest(s, n); return r.ok ? 'ok' : r.reason }
  assert.equal(reason('{nope'), 'not-json')
  assert.equal(reason('[]'), 'not-manifest')
  assert.equal(reason(m({ ...ok, files: 'x' })), 'not-manifest')
  assert.equal(reason(m({ ...ok, name: '' })), 'bad-name')
  assert.equal(reason(m({ ...ok, licence: 5 })), 'bad-licence')
  assert.equal(reason(m(ok), PACK_CAPS.manifestBytes + 1), 'too-large')
  assert.equal(reason(m({ ...ok, files: new Array(PACK_CAPS.files + 1).fill({ path: 'a', size: 1 }) }), 1), 'too-many-files')
  assert.equal(reason(m({ ...ok, files: [{ path: 'a.wav', size: -1 }] })), 'bad-file')
  assert.equal(reason(m({ ...ok, files: [{ path: 'a.wav', size: 1 }, { path: 'A.WAV', size: 1 }] })), 'duplicate-path')
  assert.equal(reason(m({ ...ok, files: [{ path: 'a', size: Number.MAX_SAFE_INTEGER }, { path: 'b', size: 5 }] })), 'too-big-total')
  for (const p of ['../x.wav', '/x.wav', 'C:\\x.wav', 'a:b', 'nul.wav', 'a.', 'a /b', 'a//b']) {
    assert.equal(reason(m({ ...ok, files: [{ path: p, size: 1 }] })), 'bad-path', p)
  }
})

test('job: result carries size, count and licence', async () => {
  const d = packDir(m(ok))
  try {
    const { ix, got } = indexer(d)
    const s = await ix.start(1)
    assert.ok('jobId' in s)
    const r = await got
    assert.deepEqual(r, { jobId: (s as { jobId: number }).jobId, state: 'done', index: { name: 'Drums', fileCount: 2, totalBytes: 150, licence: 'CC0' } })
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('job: cancel gives cancelled, wrong sender or id cannot cancel, picker cancel starts nothing', async () => {
  const d = packDir(m(ok))
  try {
    const { ix, got } = indexer(d)
    const s = (await ix.start(1)) as { jobId: number }
    assert.equal(ix.cancel(2, s.jobId), false)
    assert.equal(ix.cancel(1, s.jobId + 1), false)
    assert.equal(ix.cancel(1, s.jobId), true)
    assert.equal((await got).state, 'cancelled')
    assert.deepEqual(await indexer(null).ix.start(1), { canceled: true })
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('job: second start from the same window is busy; folders without pack.json or inside excluded fail with a code', async () => {
  const d = packDir(m(ok))
  const empty = mkdtempSync(path.join(tmpdir(), 'mm-pack-'))
  try {
    const a = indexer(d)
    await a.ix.start(1)
    assert.deepEqual(await a.ix.start(1), { busy: true })
    await a.got
    const b = indexer(empty)
    await b.ix.start(1)
    assert.deepEqual(await b.got, { jobId: 1, state: 'failed', reason: 'unreadable' })
    const c = indexer(d, [path.dirname(d)])
    await c.ix.start(1)
    assert.equal((await c.got).reason, 'excluded')
  } finally { rmSync(d, { recursive: true, force: true }); rmSync(empty, { recursive: true, force: true }) }
})

test('reader: pack.json as a directory or oversize is refused', async () => {
  const d = mkdtempSync(path.join(tmpdir(), 'mm-pack-'))
  const big = packDir('x'.repeat(PACK_CAPS.manifestBytes + 1))
  try {
    mkdirSync(path.join(d, 'pack.json'))
    assert.deepEqual(await readPackManifest(d, [], sig), { ok: false, reason: 'unreadable' })
    assert.deepEqual(await readPackManifest(big, [], sig), { ok: false, reason: 'too-large' })
  } finally { rmSync(d, { recursive: true, force: true }); rmSync(big, { recursive: true, force: true }) }
})

test('BOM is accepted and __proto__ keys are ignored', () => {
  assert.ok(parsePackManifest('\ufeff' + m(ok)).ok)
  const r = parsePackManifest('{"__proto__":{"x":1},"name":"A","files":[]}')
  assert.ok(r.ok && r.index.fileCount === 0 && !('x' in r.index))
})
