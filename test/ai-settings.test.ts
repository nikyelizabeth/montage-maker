import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createHash } from 'node:crypto'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { indexingEnabled, indexingForDisk, normalizeAi, normalizeIndexing } from '../src/shared/ai'
import { capabilitiesFor, effectiveAi } from '../src/shared/entitlements'
import { ModelManager } from '../src/main/models/manager'
import { modelsDefaultRoot } from '../src/main/profileContext'
import type { ModelEntry } from '../src/shared/models'

test('indexing: old booleans and the new union load; unknown values mean unset', () => {
  assert.equal(normalizeIndexing(true), 'basic')
  assert.equal(normalizeIndexing(false), 'off')
  assert.equal(normalizeIndexing('smart'), 'smart')
  assert.equal(normalizeIndexing('basic'), 'basic')
  assert.equal(normalizeIndexing('off'), 'off')
  assert.equal(normalizeIndexing(undefined), undefined)
  assert.equal(normalizeIndexing('turbo'), undefined)
  assert.equal(normalizeIndexing(1), undefined)
  assert.equal(indexingEnabled(undefined), true)
  assert.equal(indexingEnabled('basic'), true)
  assert.equal(indexingEnabled('off'), false)
})

test('indexing on disk: off stays false for older versions; round trip keeps the level', () => {
  assert.equal(indexingForDisk('off'), false)
  assert.equal(indexingForDisk('basic'), true)
  assert.equal(indexingForDisk('smart'), 'smart')
  assert.equal(indexingForDisk(undefined), undefined)
  for (const lvl of ['off', 'basic', 'smart'] as const) assert.equal(normalizeIndexing(indexingForDisk(lvl)), lvl)
  // A settings file from before the AI work: `"indexing": false` is still off.
  assert.equal(normalizeIndexing(JSON.parse('{"indexing":false}').indexing), 'off')
})

test('ai block keeps only valid fields', () => {
  assert.equal(normalizeAi(undefined), undefined)
  assert.equal(normalizeAi('x'), undefined)
  assert.equal(normalizeAi([]), undefined)
  assert.equal(normalizeAi({ assistant: 'yes', mode: 'root', cloud: { enabled: 1 } }), undefined)
  assert.deepEqual(normalizeAi({ assistant: true, allowProtected: false, cloud: { enabled: true, key: 'secret' }, mode: 'suggest', extra: 1 }), {
    assistant: true,
    allowProtected: false,
    cloud: { enabled: true },
    mode: 'suggest'
  })
})

test('capabilities: owner and administrator may, other profiles and the picker may not', () => {
  assert.deepEqual(capabilitiesFor({ inProfile: false, isAdmin: true }), { aiModels: true, assistant: true })
  assert.deepEqual(capabilitiesFor({ inProfile: true, isAdmin: true }), { aiModels: true, assistant: true })
  assert.deepEqual(capabilitiesFor({ inProfile: true, isAdmin: false }), { aiModels: false, assistant: false })
  assert.deepEqual(capabilitiesFor({ inProfile: false, picker: true, isAdmin: true }), { aiModels: false, assistant: false })
})

test('a restricted profile cannot switch the features on', () => {
  const none = capabilitiesFor({ inProfile: true, isAdmin: false })
  const r = effectiveAi({ assistant: true, allowProtected: true, cloud: { enabled: true }, mode: 'edit', autoApply: true }, 'smart', none)
  assert.deepEqual(r, { ai: { assistant: false, allowProtected: false, cloud: { enabled: false }, mode: 'ask', autoApply: false }, level: 'basic' })
  // automatic applying is a new explicit choice: the old Edit mode does not switch it on
  assert.equal(normalizeAi({ assistant: true, mode: 'edit' })?.autoApply, undefined)
  assert.equal(normalizeAi({ autoApply: true })?.autoApply, true)
  assert.equal(normalizeAi({ autoApply: 'yes' }), undefined)
  const all = capabilitiesFor({ inProfile: false, isAdmin: true })
  assert.deepEqual(effectiveAi({ assistant: true, mode: 'edit' }, 'smart', all), { ai: { assistant: true, mode: 'edit' }, level: 'smart' })
  assert.equal(effectiveAi(undefined, 'off', none).level, 'off')
})

test('models folder: isolated runs stay inside their throwaway folder; real runs use a sibling of the registry', () => {
  assert.equal(modelsDefaultRoot('C:\\A', 'Montage Maker Dev', {}), path.join('C:\\A', 'Montage Maker Dev Models'))
  assert.equal(modelsDefaultRoot('C:\\A', 'Montage Maker Dev', { MONTAGE_USER_DATA: 'C:\\T\\x' }), path.join('C:\\T\\x', 'models'))
})

// ---- manager gating ----
const BODY = Buffer.alloc(50_000, 3)
const SHA = createHash('sha256').update(BODY).digest('hex')
async function serve(): Promise<{ base: string; hits: () => number; close: () => Promise<void> }> {
  let n = 0
  const srv = http.createServer((_q, r) => (n++, r.setHeader('content-length', BODY.length), r.end(BODY)))
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r))
  return { base: `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, hits: () => n, close: () => new Promise((r) => (srv.closeAllConnections(), srv.close(() => r()))) }
}
const entry = (base: string, sha = SHA): ModelEntry => ({
  id: 'clip-test', role: 'embed', licence: 'MIT', licenceUrl: 'https://example.org/l', revision: 'r1',
  files: [{ name: 'a.bin', url: `${base}/a.bin`, size: BODY.length, sha256: sha }]
})

test('manager: restricted profile cannot download or remove; decoy sees nothing; no request is made', async () => {
  const s = await serve()
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-aiset-'))
  try {
    let caps = capabilitiesFor({ inProfile: true, isAdmin: false })
    let blocked = false
    const m = new ModelManager({ root, entries: [entry(s.base)], caps: () => caps, blocked: () => blocked, downloadOpts: { policy: () => true }, freeBytes: async () => 1e12 })
    let st = await m.status()
    assert.equal(st.canManage, false)
    assert.equal(st.models[0].state, 'missing')
    assert.equal((await m.download('clip-test')).ok, false)
    assert.equal((await m.remove('clip-test')).ok, false)
    assert.equal(s.hits(), 0)
    blocked = true
    assert.deepEqual(await m.status(), { available: false, canManage: false, models: [], freeBytes: null })
    assert.equal((await m.download('clip-test')).ok, false)
    blocked = false
    caps = capabilitiesFor({ inProfile: false, isAdmin: true })
    assert.equal((await m.download('nope')).ok, false)
    assert.deepEqual(await m.download('clip-test'), { ok: true })
    st = await m.status()
    assert.equal(st.models[0].state, 'installed')
    assert.equal(await m.isInstalled(entry(s.base)), true)
    assert.deepEqual(await m.remove('clip-test'), { ok: true })
    assert.equal((await m.status()).models[0].state, 'missing')
  } finally {
    await s.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('manager: unpinned entry is reported and refused; cancel keeps .part for resume', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-aiset-'))
  const srv = http.createServer((_q, r) => {
    r.setHeader('content-length', BODY.length)
    r.write(BODY.subarray(0, 1000)) // never finishes
  })
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`
  try {
    const caps = capabilitiesFor({ inProfile: false, isAdmin: true })
    const unpinned = new ModelManager({ root, entries: [entry(base, '')], caps: () => caps, freeBytes: async () => 1e12 })
    assert.equal((await unpinned.status()).models[0].state, 'unpinned')
    assert.equal((await unpinned.download('clip-test')).ok, false)

    const progress: number[] = []
    const m = new ModelManager({ root, entries: [entry(base)], caps: () => caps, downloadOpts: { policy: () => true }, freeBytes: async () => 1e12, onProgress: (p) => progress.push(p.done) })
    const run = m.download('clip-test')
    for (let i = 0; i < 100 && !progress.length; i++) await new Promise((r) => setTimeout(r, 20))
    assert.equal((await m.status()).models[0].state, 'downloading')
    assert.equal(m.cancel('clip-test').ok, true)
    const res = await run
    assert.equal(res.ok, false)
    assert.equal(res.ok === false && res.cancelled, true)
    const left: string[] = await readdir(path.join(root, 'clip-test')).catch((): string[] => [])
    // AE-download: cancel keeps `.part` so the next download can HTTP Range-resume.
    assert.ok(left.some((n) => n.endsWith('.part')))
    assert.ok(!left.includes('a.bin'), 'cancelled download must not activate an unverified file')
  } finally {
    await new Promise<void>((r) => (srv.closeAllConnections(), srv.close(() => r())))
    await rm(root, { recursive: true, force: true })
  }
})
