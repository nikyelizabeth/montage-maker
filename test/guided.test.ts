import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isExportCheckRequest, isGuidedRequest, parseLength, planGuided, planMaterial, type AssetLike } from '../src/shared/assistant/guided'
import { parseStyleReply } from '../src/shared/assistant/montagePlan'
import { loudnessFix, type LoudnessInfo } from '../src/shared/assistant/preExport'

const item = (id: string, o: Partial<AssetLike> = {}): AssetLike => ({ id, kind: 'video', duration: 20, tags: [], originalName: `${id}.mp4`, storage: { type: 'reference' }, ...o })

test('parseLength reads minutes, seconds and hours from the person\'s words', () => {
  assert.equal(parseLength('make it about 10 minutes from my beach clips'), 600)
  assert.equal(parseLength('a 1 min video'), 60)
  assert.equal(parseLength('90 seconds please'), 90)
  assert.equal(parseLength('1.5 minutes'), 90)
  assert.equal(parseLength('make an hour long montage'), 3600)
  assert.equal(parseLength('make a montage'), null)
})

test('isGuidedRequest: requests yes, questions no', () => {
  assert.ok(isGuidedRequest('Make a montage of my trip'))
  assert.ok(isGuidedRequest('make it about 10 minutes from my beach clips'))
  assert.ok(isGuidedRequest('create a 2 minute video'))
  assert.ok(!isGuidedRequest('how do I make a montage?'))
  assert.ok(!isGuidedRequest('make scene 1 longer'))
  assert.ok(!isGuidedRequest('how long is scene 2'))
})

test('isExportCheckRequest', () => {
  assert.ok(isExportCheckRequest('Is this ready to export?'))
  assert.ok(isExportCheckRequest('check my project before I export'))
  assert.ok(!isExportCheckRequest('export the video as mp4'))
})

test('planMaterial leaves out protected, missing and audio items unless allowed', () => {
  const items = [
    item('a'),
    item('p', { domain: 'd1' }),
    item('e', { storage: { type: 'object', encrypted: true } }),
    item('m', { missing: true }),
    item('s', { kind: 'audio' }),
    item('img', { kind: 'image', duration: null })
  ]
  const r = planMaterial(items, { allowProtected: false })
  assert.deepEqual(r.assets.map((a) => a.assetId), ['a', 'img'])
  assert.equal(r.skipped, 3)
  assert.equal(planMaterial(items, { allowProtected: true }).assets.length, 4)
})

test('planMaterial word filter matches tags, titles and file names; no match falls back to everything', () => {
  const items = [item('a', { tags: ['Beach'] }), item('b', { title: 'City walk' }), item('c', { originalName: 'beach_day.mp4' })]
  assert.deepEqual(planMaterial(items, { allowProtected: false, onlyTags: ['beach'] }).assets.map((a) => a.assetId), ['a', 'c'])
  const none = planMaterial(items, { allowProtected: false, onlyTags: ['volcano'] })
  assert.equal(none.assets.length, 3)
  assert.ok(none.filterIgnored)
})

test('planGuided: the person\'s length wins over the model\'s; the plan hits the target', () => {
  const items = Array.from({ length: 8 }, (_, i) => item(`a${i}`, { duration: 15 }))
  const p = planGuided({ request: 'make it about 1 minute', modelSeconds: 300, items, allowProtected: false })
  assert.ok(p.ok)
  if (!p.ok) return
  assert.equal(p.targetSeconds, 60)
  assert.ok(Math.abs(p.stats.seconds - 60) <= 3)
  const q = planGuided({ request: 'make a montage', modelSeconds: 120, items, allowProtected: false })
  assert.ok(q.ok && q.targetSeconds === 120)
  const d = planGuided({ request: 'make a montage', items, allowProtected: false })
  assert.ok(d.ok && d.targetSeconds === 60)
})

test('planGuided: nothing usable is a plain message, not a plan', () => {
  const r = planGuided({ request: 'make a montage', items: [item('p', { domain: 'x' })], allowProtected: false })
  assert.ok(!r.ok)
})

test('parseStyleReply carries the model\'s length and source words, clamped', () => {
  const r = parseStyleReply(JSON.stringify({ targetSeconds: 600, onlyTags: ['beach', ' Sun '], pace: 'fast' }))
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.targetSeconds, 600)
  assert.deepEqual(r.onlyTags, ['beach', 'Sun'])
  const big = parseStyleReply(JSON.stringify({ targetSeconds: 99999 }))
  assert.ok(big.ok && big.targetSeconds === 7200)
  const none = parseStyleReply('{}')
  assert.ok(none.ok && none.targetSeconds === null && none.onlyTags.length === 0)
})

test('loudnessFix moves loud tracks toward -14 LUFS and leaves silent or unmeasured ones', () => {
  const project = { audio: [{ id: 't1', gain: 0, assetId: 'x1' }, { id: 't2', gain: 0, assetId: 'x2' }, { id: 't3', gain: 0 }] } as never
  const info: Record<string, LoudnessInfo> = { x1: { lufs: -6, peak: -0.2 }, x2: { lufs: null, peak: null, silent: true } }
  const f = { kind: 'loudness' as const, severity: 'warning' as const, message: 'm', refs: ['t1', 't2', 't3'] }
  const b = loudnessFix(project, f, info)
  assert.ok(b)
  assert.deepEqual(b!.ops.map((o) => [o.op, o.args]), [['audio.setGain', { id: 't1', gain: -8 }]])
  assert.equal(loudnessFix(project, { ...f, kind: 'pacing' }, info), null)
  assert.equal(loudnessFix(project, { ...f, refs: ['t3'] }, info), null)
})
