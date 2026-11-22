import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conformReport, matchOffline, planConform, type ConformCandidate, type ConformOffline } from '../src/shared/ingest/conform'

const H1 = 'a'.repeat(64)
const H2 = 'b'.repeat(64)
const cand = (o: Partial<ConformCandidate> & { id: string }): ConformCandidate => ({ name: `${o.id}.mov`, path: `D:\\o\\${o.id}.mov`, exists: true, ...o })
const off = (o: Partial<ConformOffline> = {}): ConformOffline => ({ id: 'p1', name: 'A001_proxy.mp4', ...o })

test('renamed original is found by content hash', () => {
  const r = matchOffline(off({ sha256: H1 }), [cand({ id: 'x', name: 'renamed.mov', sha256: H1 }), cand({ id: 'y', sha256: H2 })])
  assert.equal(r.status, 'matched'); assert.equal(r.method, 'hash'); assert.equal(r.candidateId, 'x')
})

test('duplicate names are ambiguous, never first wins', () => {
  const r = matchOffline(off({ name: 'clip.mp4' }), [cand({ id: 'a', name: 'clip.mov' }), cand({ id: 'b', name: 'CLIP.mxf' })])
  assert.equal(r.status, 'ambiguous'); assert.deepEqual(r.candidates, ['a', 'b']); assert.equal(r.candidateId, null)
})

test('hash conflict: same name, different content is refused', () => {
  const r = matchOffline(off({ name: 'clip.mp4', sha256: H1 }), [cand({ id: 'a', name: 'clip.mov', sha256: H2 })])
  assert.equal(r.status, 'mismatch'); assert.match(r.detail, /hash differs/)
})

test('reel + timecode matches across names; different reel does not', () => {
  const o = off({ reel: 'A001', tcStart: '01:00:00:00', fps: 25 })
  assert.equal(matchOffline(o, [cand({ id: 'a', name: 'zzz.mov', reel: 'a001', tcStart: '01:00:00:00', fps: 25 })]).method, 'reel-tc')
  const r = matchOffline(o, [cand({ id: 'a', reel: 'B002', tcStart: '01:00:00:00', fps: 25 })])
  assert.equal(r.status, 'missing')
})

test('same reel but different start is a mismatch with reason', () => {
  const r = matchOffline(off({ reel: 'A001', tcStart: '01:00:00:00', fps: 25 }), [cand({ id: 'a', reel: 'A001', tcStart: '02:00:00:00', fps: 25 })])
  assert.equal(r.status, 'mismatch'); assert.match(r.detail, /no file starts at/)
})

test('different frame rate is a mismatch', () => {
  const r = matchOffline(off({ name: 'c.mp4', fps: 25 }), [cand({ id: 'a', name: 'c.mov', fps: 29.97 })])
  assert.equal(r.status, 'mismatch'); assert.match(r.detail, /Frame rate/)
})

test('partial range must fit the original', () => {
  const ok = matchOffline(off({ name: 'c.mp4', usedRange: { inSec: 2, outSec: 9 } }), [cand({ id: 'a', name: 'c.mov', durationSec: 10 })])
  assert.equal(ok.status, 'matched')
  const bad = matchOffline(off({ name: 'c.mp4', usedRange: { inSec: 2, outSec: 20 } }), [cand({ id: 'a', name: 'c.mov', durationSec: 10 })])
  assert.equal(bad.status, 'mismatch'); assert.match(bad.detail, /only 10\.00 s/)
})

test('length differing by more than tolerance on name match is a mismatch', () => {
  const r = matchOffline(off({ name: 'c.mp4', durationSec: 30 }), [cand({ id: 'a', name: 'c.mov', durationSec: 12 })])
  assert.equal(r.status, 'mismatch')
})

test('missing original: listed but not on disk, and nothing at all', () => {
  assert.equal(matchOffline(off({ sha256: H1 }), [cand({ id: 'a', sha256: H1, exists: false })]).status, 'missing')
  assert.equal(matchOffline(off(), []).status, 'missing')
})

test('profile boundary: originals from another profile are never offered', () => {
  const r = matchOffline(off({ sha256: H1, profile: 'p-work' }), [cand({ id: 'a', sha256: H1, profile: 'p-private' })])
  assert.equal(r.status, 'missing'); assert.match(r.detail, /another profile/)
})

test('plan applies only matched clips and report lists reasons', () => {
  const plan = planConform(
    [off({ id: 'p1', sha256: H1 }), off({ id: 'p2', name: 'gone.mp4' })],
    [cand({ id: 'x', sha256: H1 })]
  )
  assert.deepEqual(plan.apply, [{ offlineId: 'p1', candidateId: 'x' }])
  assert.deepEqual(plan.counts, { matched: 1, missing: 1, ambiguous: 0, mismatch: 0 })
  const txt = conformReport(plan, (id) => id)
  assert.match(txt, /MISSING: p2 — No original found/)
})
