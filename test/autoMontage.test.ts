import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMontageOp, newMontageState, parseMontageState, planAutoMontage, scoreShot, type Shot } from '../src/shared/montage/autoMontage'

const shots: Shot[] = [
  { assetId: 'a', kind: 'video', seconds: 20, features: { sharpness: 0.9, subjects: 0.8, shake: 0.1 }, moments: [{ start: 8, end: 12, score: 0.9 }], tags: ['beach'] },
  { assetId: 'b', kind: 'video', seconds: 15, features: { sharpness: 0.4, shake: 0.8 }, tags: ['city'] },
  { assetId: 'c', kind: 'video', seconds: 12, features: { sharpness: 0.8 }, duplicateGroup: 'g' },
  { assetId: 'd', kind: 'video', seconds: 12, features: { sharpness: 0.5 }, duplicateGroup: 'g' },
  { assetId: 'e', kind: 'image', seconds: null, features: { exposure: 0.9 } }
]
const beats = Array.from({ length: 41 }, (_v, i) => i * 0.5) // 120 bpm, 20 s
const base = { shots, beats, step: 2 as const, beatsPerBar: 4 }

test('fixed seed gives an identical EDL; another seed may differ only in ties', () => {
  const a = planAutoMontage({ ...base, state: newMontageState(20, 7) })
  const b = planAutoMontage({ ...base, state: newMontageState(20, 7) })
  assert.ok(a.ok && b.ok)
  assert.deepEqual(a.ok && a.edl, b.ok && b.edl)
})

test('hits the target length, cuts land on the beat grid, every entry explains itself', () => {
  const p = planAutoMontage({ ...base, state: newMontageState(20) })
  assert.ok(p.ok)
  assert.ok(Math.abs(p.stats.seconds - 20) < 0.05)
  assert.ok(p.edl.length >= 5)
  for (const e of p.edl.slice(1)) {
    assert.ok(e.onBeat)
    assert.ok(Math.abs(e.start * 2 - Math.round(e.start * 2)) < 1e-6, `cut ${e.start} is on a beat`)
    assert.ok(e.why.length > 0)
  }
  // Ordinary ops: a scene + a clip per cut.
  const ops = p.batches.flatMap((b) => b.ops)
  assert.equal(ops.filter((o) => o.op === 'scene.add').length, p.edl.length)
  assert.equal(ops.filter((o) => o.op === 'clip.add').length, p.edl.length)
})

test('duplicates collapse to the best; best moment is chosen', () => {
  const p = planAutoMontage({ ...base, state: newMontageState(20) })
  assert.ok(p.ok)
  const ids = p.edl.map((e) => e.assetId)
  assert.ok(ids.includes('c'))
  assert.ok(!ids.includes('d'))
  assert.equal(p.stats.duplicates, 1)
  const a = p.edl.find((e) => e.assetId === 'a')
  assert.ok(a && a.sourceStart === 8 && a.why.includes('best moment'))
})

test('keep, exclude, more-of and regenerate are immutable state ops', () => {
  const s0 = newMontageState(20)
  const s1 = applyMontageOp(applyMontageOp(s0, { op: 'exclude', assetId: 'a' }), { op: 'keep', assetId: 'b' })
  assert.deepEqual(s0.exclude, [])
  assert.deepEqual(s1.exclude, ['a'])
  assert.deepEqual(s1.keep, ['b'])
  assert.deepEqual(applyMontageOp(s1, { op: 'keep', assetId: 'a' }).exclude, [])
  assert.equal(applyMontageOp(s0, { op: 'regenerate' }).seed, s0.seed + 1)
  assert.equal(applyMontageOp(s0, { op: 'moreOf', tag: ' Beach ' }).tagBias.beach, 0.5)
  const p = planAutoMontage({ ...base, state: s1 })
  assert.ok(p.ok)
  assert.ok(!p.edl.some((e) => e.assetId === 'a'))
  assert.equal(p.edl[0].assetId, 'b')
  assert.ok(p.edl[0].why.includes('kept by you'))
  assert.equal(p.stats.excluded, 1)
})

test('restore undoes Leave out without touching keep or seed', () => {
  const s = applyMontageOp(applyMontageOp(applyMontageOp(newMontageState(20), { op: 'keep', assetId: 'b' }), { op: 'regenerate' }), { op: 'exclude', assetId: 'a' })
  const r = applyMontageOp(s, { op: 'restore', assetId: 'a' })
  assert.deepEqual(r.exclude, [])
  assert.deepEqual(r.keep, ['b'])
  assert.equal(r.seed, s.seed)
  assert.deepEqual(s.exclude, ['a'])
})

test('more-of a tag raises its score with an explanation', () => {
  const plain = scoreShot(shots[1])
  const more = scoreShot(shots[1], { city: 1 })
  assert.ok(more.score > plain.score)
  assert.ok(more.why.includes('more of city'))
})

test('protected assets are refused, never planned', () => {
  const p = planAutoMontage({ ...base, state: newMontageState(20), protectedAssets: ['a', 'b'] })
  assert.ok(p.ok)
  assert.ok(!p.edl.some((e) => e.assetId === 'a' || e.assetId === 'b'))
  const only = planAutoMontage({ shots: [shots[0]], state: newMontageState(20), protectedAssets: ['a'] })
  assert.ok(!only.ok && only.reason === 'protected')
})

test('bad target and no material fail cleanly; no beats falls back to even cuts', () => {
  const bad = planAutoMontage({ ...base, state: newMontageState(1) })
  assert.ok(!bad.ok && bad.reason === 'bad-target')
  const none = planAutoMontage({ shots: [], state: newMontageState(20) })
  assert.ok(!none.ok && none.reason === 'no-material')
  const nb = planAutoMontage({ shots, state: newMontageState(20), fallbackCutSeconds: 4 })
  assert.ok(nb.ok && nb.stats.onBeat === 0 && nb.edl.length === 5)
})

test('parseMontageState: old projects (none) give null; unknown fields are tolerated', () => {
  assert.equal(parseMontageState(undefined), null)
  assert.equal(parseMontageState({}), null)
  const s = parseMontageState({ targetSeconds: 30, seed: 3, keep: ['x', 4], future: true })
  assert.deepEqual(s, { seed: 3, targetSeconds: 30, keep: ['x'], exclude: [], tagBias: {} })
})
