import test from 'node:test'
import assert from 'node:assert/strict'
import { bindingMetaFor, checkOriginal, emptyBindingIndex, findProxy, makeBinding, parseBindingIndex, parseReelTc, withBinding } from '../src/shared/ingest/proxyBinding'

const H1 = 'a'.repeat(64)
const H2 = 'b'.repeat(64)
const P1 = 'c'.repeat(64)
const base = { sourceSha256: H1, sourceSize: 1000, reel: 'A001', tcStart: '01:02:03:04', proxyName: 'k1.mp4', proxySize: 50, proxySha256: P1 }

test('binding round-trips through the index and keeps reel/TC', () => {
  const idx = withBinding(emptyBindingIndex(), makeBinding(base))
  const back = parseBindingIndex(JSON.stringify(idx))
  assert.equal(back.bindings[H1]?.reel, 'A001')
  assert.equal(back.bindings[H1]?.tcStart, '01:02:03:04')
})

test('malformed hash, timecode or index is rejected / ignored', () => {
  assert.throws(() => makeBinding({ ...base, sourceSha256: 'xyz' }))
  assert.throws(() => makeBinding({ ...base, tcStart: '1:2:3' }))
  assert.deepEqual(parseBindingIndex('not json'), emptyBindingIndex())
  assert.deepEqual(parseBindingIndex(JSON.stringify({ version: 1, bindings: { [H2]: { ...base, version: 1 } } })).bindings, {})
})

test('missing original and hash mismatch are reported', () => {
  const b = makeBinding(base)
  assert.equal(checkOriginal(b, null), 'missing-original')
  assert.equal(checkOriginal(b, { size: 1000, sha256: H2 }), 'hash-mismatch')
  assert.equal(checkOriginal(b, { size: 999, sha256: H1 }), 'hash-mismatch')
  assert.equal(checkOriginal(b, { size: 1000, sha256: H1.toUpperCase() }), 'ok')
})

test('renamed proxy is found by hash; size alone is not trusted', () => {
  const b = makeBinding(base)
  assert.equal(findProxy(b, [{ name: 'k1.mp4', size: 50 }])?.name, 'k1.mp4')
  assert.equal(findProxy(b, [{ name: 'renamed.mp4', size: 50, sha256: P1 }])?.name, 'renamed.mp4')
  assert.equal(findProxy(b, [{ name: 'other.mp4', size: 50 }]), null)
  assert.equal(findProxy(b, [{ name: 'k1.mp4', size: 50, sha256: H2 }]), null)
})

test('prepare-after-offload: binding made from offload hash replaces an earlier one for the same original', () => {
  let idx = withBinding(emptyBindingIndex(), makeBinding(base))
  idx = withBinding(idx, makeBinding({ ...base, proxyName: 'k2.mp4' }))
  assert.equal(Object.keys(idx.bindings).length, 1)
  assert.equal(idx.bindings[H1]?.proxyName, 'k2.mp4')
})

test('bindingMetaFor: hash from the asset, reel/TC kept, stale or missing hash gives none', () => {
  const key = '10|20'
  assert.deepEqual(bindingMetaFor({ sha256: H1.toUpperCase(), hashSource: key, reel: 'A001', tcStart: '01:02:03:04' }, key), { sourceSha256: H1, reel: 'A001', tcStart: '01:02:03:04' })
  assert.equal(bindingMetaFor({ sha256: H1 }, key)?.sourceSha256, H1) // object asset: no hashSource
  assert.equal(bindingMetaFor({}, key), null) // prepare without offload/hash data: no binding, no error
  assert.equal(bindingMetaFor({ sha256: H1, hashSource: '9|9' }, key), null) // file changed since hashing
  assert.equal(bindingMetaFor({ sha256: 'nope' }, key), null)
  assert.equal(bindingMetaFor({ sha256: H1, tcStart: 'bad' }, key)?.tcStart, undefined)
})

test('parseReelTc: present, absent and malformed tags', () => {
  assert.deepEqual(parseReelTc([{ TIMECODE: '01:02:03:04', reel_name: ' A001 ' }]), { reel: 'A001', tcStart: '01:02:03:04' })
  assert.deepEqual(parseReelTc([undefined, { timecode: '01:02:03;04' }, { reel_name: 'B7' }]), { reel: 'B7', tcStart: '01:02:03;04' })
  assert.deepEqual(parseReelTc([{ creation_time: 'x' }, null]), { reel: undefined, tcStart: undefined })
  assert.equal(parseReelTc([{ timecode: '1:2:3:4' }]).tcStart, undefined)
  assert.equal(parseReelTc([{ reel_name: '   ' }]).reel, undefined)
  assert.equal(parseReelTc([{ timecode: '00:00:00:00' }, { timecode: '01:00:00:00' }]).tcStart, '00:00:00:00') // first source wins
})
