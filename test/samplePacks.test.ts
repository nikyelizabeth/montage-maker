import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePackManifest, PACK_CAPS } from '../src/main/library/samplePacks'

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

test('BOM is accepted and __proto__ keys are ignored', () => {
  assert.ok(parsePackManifest('\ufeff' + m(ok)).ok)
  const r = parsePackManifest('{"__proto__":{"x":1},"name":"A","files":[]}')
  assert.ok(r.ok && r.index.fileCount === 0 && !('x' in r.index))
})
