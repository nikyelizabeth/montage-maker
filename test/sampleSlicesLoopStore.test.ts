import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyseAndStoreLoop, storedLoop, type AnalysisCaches } from '../src/shared/music/sampleSlices'
import { analysisCacheKey, validateAnalysisData } from '../src/shared/music/analysis'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'

/** DAW-D13c2 cp4: the loop result is stored under `loop` v1, read back, ignored when old, and kept private for protected media. */
const SR = 48000
const sine = (n: number): number[] => Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 480 * i) / SR))
const caches = (): AnalysisCaches => ({ shared: new Map(), private: new Map() })
const hash = 'a'.repeat(64)
const ref = { contentHash: hash, protected: false, sampleRate: SR }

test('a fixture loop is stored and read back; a silent file stores none', () => {
  const c = caches()
  assert.equal(storedLoop(c, ref), null, 'nothing stored: no loop control')
  const found = analyseAndStoreLoop(c, ref, sine(SR))
  assert.ok(found)
  assert.deepEqual(storedLoop(c, ref), found)
  const c2 = caches()
  assert.equal(analyseAndStoreLoop(c2, ref, new Array<number>(SR).fill(0)), null)
  assert.equal(c2.shared.size + c2.private.size, 0, 'silence stores nothing')
})

test('an entry from another analyser version, or invalid data, is ignored', () => {
  const c = caches()
  analyseAndStoreLoop(c, ref, sine(SR))
  const [[key, data]] = [...c.shared.entries()]
  assert.equal(key, analysisCacheKey({ contentHash: hash, analyser: { id: 'loop', version: 1 }, hopSize: 1 }))
  const old = caches()
  old.shared.set(analysisCacheKey({ contentHash: hash, analyser: { id: 'loop', version: 0 }, hopSize: 1 }), data!)
  assert.equal(storedLoop(old, ref), null, 'version 0 entry is not read as version 1')
  const bad = caches()
  bad.shared.set(key!, { ...data!, loop: { startSample: 10, endSample: 5, score: 1 } })
  assert.equal(storedLoop(bad, ref), null, 'end before start is invalid')
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 1, loop: { startSample: 1, endSample: 2, score: 2 } }))
})

test('protected media is stored only in the private location', () => {
  const c = caches()
  const p = { ...ref, protected: true }
  assert.ok(analyseAndStoreLoop(c, p, sine(SR)))
  assert.equal(c.shared.size, 0, 'nothing in the shared cache')
  assert.equal(c.private.size, 1)
  assert.ok(storedLoop(c, p))
})

test('zone loop fields: valid kept, invalid make the sampler invalid, never reach the wire', () => {
  const zone = (extra: object): { sampler: unknown } => ({ sampler: { zones: [{ media: 'm1', rootNote: 60, ...extra }] } })
  assert.ok(samplerFromInstrument(zone({})))
  const withLoop = samplerFromInstrument(zone({ loopStartSample: 10, loopEndSample: 500 }))
  assert.equal(withLoop?.zones[0]?.loopEndSample, 500)
  assert.equal(samplerFromInstrument(zone({ loopStartSample: 500, loopEndSample: 10 })), null)
  assert.equal(samplerFromInstrument(zone({ loopStartSample: 10 })), null)
  assert.equal(samplerFromInstrument(zone({ loopStartSample: -1, loopEndSample: 4 })), null)
})
