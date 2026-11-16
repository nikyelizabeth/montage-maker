import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BUS_FORMAT_IDS, BusFormatError, applyBusConversion, busConversion, busFormatChannelCount, busFormatLayout, busFormatName,
  conversionGain, conversionPeakGain, parseBusFormatId, resolveBusGraph, type BusFormatId,
} from '../src/shared/music/busFormat'

const SQ = Math.SQRT1_2
const roles = (id: BusFormatId): string[] => busFormatLayout(id).channels.map(c => (c.kind === 'speaker' ? c.role : '#'))
const near = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} != ${b}`)

/** Fixture: expected non-zero gains "fromRole>toRole" -> gain. Every other crosspoint must be exactly 0. */
function expectMatrix(from: BusFormatId, to: BusFormatId, expected: Record<string, number>): void {
  const c = busConversion(from, to)
  const sr = roles(from)
  const dr = roles(to)
  const seen = new Set<string>()
  for (let i = 0; i < c.sourceCount; i++) {
    for (let j = 0; j < c.destCount; j++) {
      const key = `${sr[i]}>${dr[j]}`
      const g = conversionGain(c, i, j)
      if (key in expected) { near(g, expected[key], `${from}->${to} ${key}`); seen.add(key) } else assert.equal(g, 0, `${from}->${to} ${key} should be 0`)
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(expected).sort(), `${from}->${to}: every fixture crosspoint exists`)
}

test('bus formats: ids, channel counts and channel order', () => {
  assert.deepEqual([...BUS_FORMAT_IDS], ['mono', '2.0', 'lcr', '5.1', '7.1', '7.1.4'])
  assert.deepEqual(BUS_FORMAT_IDS.map(busFormatChannelCount), [1, 2, 3, 6, 8, 12])
  assert.deepEqual(roles('lcr'), ['L', 'R', 'C'])
  assert.deepEqual(roles('5.1'), ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'])
  assert.deepEqual(roles('7.1.4'), ['L', 'R', 'C', 'LFE', 'Lss', 'Rss', 'Lrs', 'Rrs', 'Ltf', 'Rtf', 'Ltb', 'Rtb'])
  assert.equal(busFormatName('2.0'), 'Stereo')
  assert.equal(busFormatName('mono'), 'Mono')
  assert.equal(busFormatName('lcr'), 'LCR')
})

test('parseBusFormatId rejects unknown and non-string ids', () => {
  assert.equal(parseBusFormatId('7.1.4'), '7.1.4')
  for (const bad of ['5.1.2', 'stereo', '', 2, null, undefined, {}]) assert.throws(() => parseBusFormatId(bad), BusFormatError)
})

test('identity conversions for every format', () => {
  for (const id of BUS_FORMAT_IDS) {
    const c = busConversion(id, id)
    assert.equal(c.kind, 'identity')
    for (let i = 0; i < c.sourceCount; i++) for (let j = 0; j < c.destCount; j++) assert.equal(conversionGain(c, i, j), i === j ? 1 : 0)
    assert.equal(conversionPeakGain(c), 1)
  }
})

test('downmix fixtures', () => {
  expectMatrix('2.0', 'mono', { 'L>C': SQ, 'R>C': SQ })
  expectMatrix('lcr', '2.0', { 'L>L': 1, 'R>R': 1, 'C>L': SQ, 'C>R': SQ })
  expectMatrix('5.1', '2.0', { 'L>L': 1, 'R>R': 1, 'C>L': SQ, 'C>R': SQ, 'Ls>L': SQ, 'Rs>R': SQ })
  expectMatrix('5.1', 'mono', { 'L>C': SQ, 'R>C': SQ, 'C>C': 1, 'Ls>C': 0.5, 'Rs>C': 0.5 })
  expectMatrix('5.1', 'lcr', { 'L>L': 1, 'R>R': 1, 'C>C': 1, 'Ls>L': SQ, 'Rs>R': SQ })
  expectMatrix('7.1', '5.1', { 'L>L': 1, 'R>R': 1, 'C>C': 1, 'LFE>LFE': 1, 'Lss>Ls': 1, 'Rss>Rs': 1, 'Lrs>Ls': SQ, 'Rrs>Rs': SQ })
  expectMatrix('7.1.4', '7.1', {
    'L>L': 1, 'R>R': 1, 'C>C': 1, 'LFE>LFE': 1, 'Lss>Lss': 1, 'Rss>Rss': 1, 'Lrs>Lrs': 1, 'Rrs>Rrs': 1,
    'Ltf>L': SQ, 'Rtf>R': SQ, 'Ltb>L': SQ, 'Rtb>R': SQ,
  })
  expectMatrix('7.1.4', '2.0', {
    'L>L': 1, 'R>R': 1, 'C>L': SQ, 'C>R': SQ, 'Lss>L': SQ, 'Rss>R': SQ, 'Lrs>L': SQ, 'Rrs>R': SQ,
    'Ltf>L': SQ, 'Rtf>R': SQ, 'Ltb>L': SQ, 'Rtb>R': SQ,
  })
  for (const [a, b] of [['5.1', '2.0'], ['7.1', '5.1'], ['7.1.4', 'mono'], ['lcr', 'mono']] as const) assert.equal(busConversion(a, b).kind, 'downmix')
})

test('upmix never invents content', () => {
  expectMatrix('mono', '2.0', { 'C>L': SQ, 'C>R': SQ })
  expectMatrix('mono', '5.1', { 'C>C': 1 })
  expectMatrix('2.0', '5.1', { 'L>L': 1, 'R>R': 1 })
  expectMatrix('2.0', 'lcr', { 'L>L': 1, 'R>R': 1 })
  expectMatrix('5.1', '7.1', { 'L>L': 1, 'R>R': 1, 'C>C': 1, 'LFE>LFE': 1, 'Ls>Lss': 1, 'Rs>Rss': 1 })
  expectMatrix('7.1', '7.1.4', { 'L>L': 1, 'R>R': 1, 'C>C': 1, 'LFE>LFE': 1, 'Lss>Lss': 1, 'Rss>Rss': 1, 'Lrs>Lrs': 1, 'Rrs>Rrs': 1 })
  for (const a of BUS_FORMAT_IDS) {
    for (const b of BUS_FORMAT_IDS) {
      const c = busConversion(a, b)
      if (c.kind === 'upmix') assert.ok(conversionPeakGain(c) <= 1 + 1e-12, `${a}->${b} upmix never raises the peak`)
    }
  }
})

test('LFE is dropped when the destination has none, kept 1:1 when it has one', () => {
  for (const dst of ['mono', '2.0', 'lcr'] as const) {
    const c = busConversion('5.1', dst)
    for (let j = 0; j < c.destCount; j++) assert.equal(conversionGain(c, 3, j), 0, `5.1 LFE -> ${dst}`)
  }
  near(conversionGain(busConversion('5.1', '7.1.4'), 3, 3), 1, 'LFE 5.1 -> 7.1.4')
})

test('peak gain fixtures (headroom)', () => {
  near(conversionPeakGain(busConversion('5.1', '2.0')), 1 + 2 * SQ, '5.1 -> 2.0')
  near(conversionPeakGain(busConversion('2.0', 'mono')), 2 * SQ, '2.0 -> mono')
  near(conversionPeakGain(busConversion('7.1.4', '2.0')), 1 + 5 * SQ, '7.1.4 -> 2.0')
})

test('every pair converts and keeps gains within 0..1', () => {
  for (const a of BUS_FORMAT_IDS) {
    for (const b of BUS_FORMAT_IDS) {
      const c = busConversion(a, b)
      assert.equal(c.sourceCount, busFormatChannelCount(a))
      assert.equal(c.destCount, busFormatChannelCount(b))
      for (const g of c.gains) assert.ok(g >= 0 && g <= 1, `${a}->${b} gain ${g}`)
      // every non-LFE source channel reaches at least one destination channel (nothing silently lost except LFE)
      const lfe = roles(a).indexOf('LFE')
      for (let i = 0; i < c.sourceCount; i++) {
        if (i === lfe) continue
        let any = false
        for (let j = 0; j < c.destCount; j++) if (conversionGain(c, i, j) > 0) any = true
        assert.ok(any, `${a}->${b}: source channel ${roles(a)[i]} reaches the destination`)
      }
    }
  }
})

test('applyBusConversion mixes per the matrix and never writes the source', () => {
  const c = busConversion('5.1', '2.0')
  const src = [[1, 0], [0, 1], [0.5, 0.5], [1, 1], [0.25, 0], [0, 0.25]].map(a => Float32Array.from(a))
  const copy = src.map(a => Float32Array.from(a))
  const out = applyBusConversion(c, src)
  assert.deepEqual(src, copy)
  assert.equal(out.length, 2)
  assert.ok(Math.abs(out[0][0] - (1 + 0.5 * SQ + 0.25 * SQ)) < 1e-6) // Float32 output
  assert.ok(Math.abs(out[1][0] - 0.5 * SQ) < 1e-6)
  assert.ok(Math.abs(out[1][1] - (1 + 0.5 * SQ + 0.25 * SQ)) < 1e-6)
  assert.throws(() => applyBusConversion(c, src.slice(0, 5)), BusFormatError)
  assert.throws(() => applyBusConversion(c, [...src.slice(0, 5), new Float32Array(3)]), BusFormatError)
})

test('bus graph: order, conversions and channel total', () => {
  const g = resolveBusGraph(
    [{ id: 'master', format: '2.0' }, { id: 'film', format: '5.1' }, { id: 'vox', format: 'mono' }, { id: 'atmos', format: '7.1.4' }],
    [{ from: 'film', to: 'master' }, { from: 'vox', to: 'film' }, { from: 'atmos', to: 'film' }, { from: 'vox', to: 'master' }],
  )
  assert.deepEqual(g.order, ['vox', 'atmos', 'film', 'master'])
  assert.equal(g.totalChannels, 2 + 6 + 1 + 12)
  assert.deepEqual(g.edges.map(e => `${e.from}>${e.to}:${e.conversion.kind}`), ['film>master:downmix', 'vox>film:upmix', 'atmos>film:downmix', 'vox>master:upmix'])
})

test('bus graph rejects bad input', () => {
  const two = [{ id: 'a', format: '2.0' as const }, { id: 'b', format: '5.1' as const }]
  assert.throws(() => resolveBusGraph([...two, { id: 'a', format: 'mono' }], []), /duplicate bus id/)
  assert.throws(() => resolveBusGraph([{ id: '', format: '2.0' }], []), BusFormatError)
  assert.throws(() => resolveBusGraph([{ id: 'x', format: '22.2' as BusFormatId }], []), /unknown bus format/)
  assert.throws(() => resolveBusGraph(two, [{ from: 'a', to: 'zz' }]), /unknown bus zz/)
  assert.throws(() => resolveBusGraph(two, [{ from: 'a', to: 'a' }]), /feeds itself/)
  assert.throws(() => resolveBusGraph(two, [{ from: 'a', to: 'b' }, { from: 'a', to: 'b' }]), /duplicate connection/)
  assert.throws(() => resolveBusGraph(
    [...two, { id: 'c', format: 'lcr' }], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }],
  ), /feedback loop/)
  const many = Array.from({ length: 4097 }, (_, i) => ({ id: `b${i}`, format: '2.0' as const }))
  assert.throws(() => resolveBusGraph(many, []), /too many buses/)
})
