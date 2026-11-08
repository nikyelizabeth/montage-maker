import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLoopFinder, type LoopSource } from '../src/main/library/loopFind'
import { analysisCacheKey } from '../src/shared/music/analysis'
import { loopAtFileRate, type AnalysisCaches } from '../src/shared/music/sampleSlices'

/** DAW-D13c3 cp1: the loop finder stores, reads back, ignores an old version, and keeps protected results private. */
const SR = 48000
const sine = (n: number): number[] => Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 480 * i) / SR))
const src = (over: Partial<LoopSource> = {}): LoopSource => ({ ref: 'r', contentHash: 'a'.repeat(64), sampleRate: SR, protected: false, ...over })
const setup = (s: LoopSource | null, onDecode?: () => void) => {
  const caches: AnalysisCaches = { shared: new Map(), private: new Map() }
  let decodes = 0
  const f = createLoopFinder({ lookup: async () => s, decode: async () => { decodes++; onDecode?.(); return sine(SR) } }, caches)
  return { f, caches, decodes: () => decodes }
}

test('find stores, then reads back without decoding again', async () => {
  const { f, caches, decodes } = setup(src())
  assert.equal(await f.stored('x'), null, 'nothing stored: no loop control')
  const r = await f.find('x')
  assert.ok(r.ok && r.loop)
  assert.equal(caches.shared.size, 1)
  assert.deepEqual((await f.stored('x'))?.loop, r.ok ? r.loop : null)
  await f.find('x')
  assert.equal(decodes(), 1, 'second call used the stored loop')
})

test('an entry from an older analyser version is ignored and re-analysed', async () => {
  const { f, caches, decodes } = setup(src())
  await f.find('x')
  const [[key, data]] = [...caches.shared.entries()]
  caches.shared.clear()
  caches.shared.set(analysisCacheKey({ contentHash: 'a'.repeat(64), analyser: { id: 'loop', version: 0 }, hopSize: 1 }), data!)
  assert.notEqual(key, [...caches.shared.keys()][0])
  assert.equal(await f.stored('x'), null)
  await f.find('x')
  assert.equal(decodes(), 2)
})

test('a protected item writes only to the private store, and lock clears it', async () => {
  const { f, caches } = setup(src({ protected: true }))
  const r = await f.find('x')
  assert.ok(r.ok && r.loop)
  assert.equal(caches.shared.size, 0)
  assert.equal(caches.private.size, 1)
  f.clearPrivate()
  assert.equal(caches.private.size, 0)
})

test('loop points are scaled to the file rate and bad input gives null', () => {
  assert.deepEqual(loopAtFileRate({ startSample: 100, endSample: 48000 }, 48000, 44100), { loopStartSample: 92, loopEndSample: 44100 })
  assert.equal(loopAtFileRate({ startSample: 10, endSample: 10 }, 48000, 48000), null)
  assert.equal(loopAtFileRate({ startSample: 0, endSample: 5 }, 0, 48000), null)
})

test('an unavailable item, a bad key and a decode failure give an error and store nothing', async () => {
  const a = setup(null)
  assert.equal((await a.f.find('x')).ok, false)
  const b = setup(src({ contentHash: '../etc' }))
  assert.equal((await b.f.find('x')).ok, false)
  const caches: AnalysisCaches = { shared: new Map(), private: new Map() }
  const f = createLoopFinder({ lookup: async () => src(), decode: async () => { throw new Error('too long') } }, caches)
  const r = await f.find('x')
  assert.deepEqual(r, { ok: false, error: 'too long' })
  assert.equal(caches.shared.size, 0)
})
