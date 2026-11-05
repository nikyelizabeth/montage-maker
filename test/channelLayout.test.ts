import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ChannelLayoutError, DEFAULT_LAYOUT_ID, MAX_SAMPLE_RATE_HZ, STANDARD_LAYOUTS, customSpeakerLayout, defaultLayout, defaultRouting, discreteLayout,
  getStandardLayout, isStereo, layoutChannelAt, layoutChannelCount, lfeChannelIndices, parseLayout, parseRoutingMatrix, parseSampleRate,
  type ChannelSpec, type Layout, type RoutingMatrix, type SpeakerRole,
} from '../src/shared/music/channelLayout'

const roles = (l: Layout): string[] => l.kind === 'speakers'
  ? l.channels.map(c => (c.kind === 'speaker' ? c.role : `#${c.index}`))
  : []
const std = (id: string): Layout => {
  const l = getStandardLayout(id)
  assert.ok(l, `missing ${id}`)
  return l
}
const spk = (...r: SpeakerRole[]): ChannelSpec[] => r.map(role => ({ kind: 'speaker', role }))
// route list as "from>to@gain", gains rounded to 4 places, sorted for comparison
const routeKeys = (m: RoutingMatrix): string[] => m.routes
  .map(r => `${r.from}>${r.to}@${Math.round(r.gain * 10000) / 10000}`)
  .sort()
const SQ = 0.7071

test('standard layouts: channel counts, roles, LFE flags', () => {
  const expected: Record<string, [number, number]> = {
    mono: [1, 0], '2.0': [2, 0], '5.1': [6, 1], '5.1.2': [8, 1], '7.1': [8, 1], '7.1.4': [12, 1], '7.1.6': [14, 1],
    '9.1.4': [14, 1], '9.1.6': [16, 1], '11.1.2': [14, 1], '11.1.8': [20, 1],
  }
  assert.deepEqual(STANDARD_LAYOUTS.map(l => l.id).sort(), Object.keys(expected).sort())
  for (const [id, [count, lfe]] of Object.entries(expected)) {
    const l = std(id)
    assert.equal(layoutChannelCount(l), count, `${id} count`)
    assert.equal(lfeChannelIndices(l).length, lfe, `${id} LFE`)
    const r = roles(l)
    assert.equal(new Set(r).size, r.length, `${id} roles unique`)
    assert.ok(l.kind === 'speakers' && l.channels.every(c => c.kind === 'speaker'), `${id} all speaker roles`)
  }
  assert.deepEqual(roles(std('5.1')), ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'])
  assert.deepEqual(roles(std('7.1')), ['L', 'R', 'C', 'LFE', 'Lss', 'Rss', 'Lrs', 'Rrs'])
  assert.deepEqual(roles(std('9.1.4')).slice(8, 10), ['Lw', 'Rw'])
  assert.deepEqual(lfeChannelIndices(std('5.1')), [3])
})

test('stereo is the default for new tracks, buses and clips', () => {
  assert.equal(DEFAULT_LAYOUT_ID, '2.0')
  assert.equal(defaultLayout().id, '2.0')
  assert.equal(layoutChannelCount(defaultLayout()), 2)
  assert.ok(isStereo(defaultLayout()))
  assert.equal(isStereo(std('5.1')), false)
  assert.equal(isStereo(std('mono')), false)
})

test('registry ids are unique and resolve by id', () => {
  const ids = STANDARD_LAYOUTS.map(l => l.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(getStandardLayout('nope'), undefined)
})

test('custom speaker layout with positions and LFE', () => {
  const l = customSpeakerLayout('quad-up', 'Quad + top', [
    { kind: 'speaker', role: 'L', position: { azimuth: 30, elevation: 0, distance: 2 } },
    { kind: 'speaker', role: 'R', position: { azimuth: -30 } },
    { kind: 'speaker', role: 'Ltf', position: { azimuth: 45, elevation: 35 } },
    { kind: 'speaker', role: 'LFE' },
  ])
  assert.equal(layoutChannelCount(l), 4)
  assert.deepEqual(lfeChannelIndices(l), [3])
  assert.deepEqual(layoutChannelAt(l, 2), { kind: 'speaker', role: 'Ltf', position: { azimuth: 45, elevation: 35 } })
  assert.throws(() => layoutChannelAt(l, 4), ChannelLayoutError)
})

test('discrete N channels: no maximum, no per-channel allocation', () => {
  const big = discreteLayout('d1e9', 'Discrete', 1_000_000_000)
  assert.equal(layoutChannelCount(big), 1_000_000_000)
  assert.deepEqual(layoutChannelAt(big, 999_999_999), { kind: 'discrete', index: 999_999_999 })
  assert.deepEqual(lfeChannelIndices(big), [])
  assert.equal(discreteLayout('d3', 'Three', 3).kind, 'discrete')
})

test('discrete and speaker layouts reject bad counts and indices', () => {
  assert.throws(() => discreteLayout('d0', 'Zero', 0), ChannelLayoutError)
  assert.throws(() => discreteLayout('dhuge', 'Huge', 2 ** 53), ChannelLayoutError)
  assert.throws(() => discreteLayout('dfrac', 'Frac', 1.5), ChannelLayoutError)
  assert.throws(() => discreteLayout('dnan', 'NaN', Number.NaN), ChannelLayoutError)
  assert.throws(() => parseLayout({ kind: 'speakers', id: 'x', name: 'x', channels: [{ kind: 'discrete', index: -1 }] }), ChannelLayoutError)
})

test('project-file validation rejects unknown roles, bad positions and malformed layouts', () => {
  const ok = (channels: unknown) => parseLayout({ kind: 'speakers', id: 'x', name: 'x', channels })
  assert.throws(() => ok([{ kind: 'speaker', role: 'Xx' }]), /unknown speaker role/)
  assert.throws(() => ok([{ kind: 'speaker', role: 'constructor' }]), /unknown speaker role/)
  assert.throws(() => ok([{ kind: 'speaker', role: 'L', position: { azimuth: 181 } }]), ChannelLayoutError)
  assert.throws(() => ok([{ kind: 'speaker', role: 'L', position: { elevation: Number.NaN } }]), ChannelLayoutError)
  assert.throws(() => ok([{ kind: 'speaker', role: 'L', position: { distance: -1 } }]), ChannelLayoutError)
  assert.throws(() => ok([]), ChannelLayoutError)
  assert.throws(() => ok('L'), ChannelLayoutError)
  assert.throws(() => parseLayout({ kind: 'mystery', id: 'x', name: 'x' }), ChannelLayoutError)
  assert.throws(() => parseLayout({ kind: 'speakers', id: '', name: 'x', channels: spk('L') }), ChannelLayoutError)
  assert.throws(() => parseLayout(null), ChannelLayoutError)
  const good = parseLayout({ kind: 'speakers', id: 'x', name: 'x', channels: [{ kind: 'speaker', role: 'L', position: { azimuth: -180, elevation: 90, distance: 0 } }] })
  assert.equal(layoutChannelCount(good), 1)
})

test('default routing: identity for the same layout', () => {
  const m = defaultRouting(std('5.1'), std('5.1'))
  assert.equal(m.routes.length, 6)
  assert.deepEqual(routeKeys(m), ['0>0@1', '1>1@1', '2>2@1', '3>3@1', '4>4@1', '5>5@1'])
})

test('default routing: stereo to mono and back (-3 dB folds)', () => {
  assert.deepEqual(routeKeys(defaultRouting(std('2.0'), std('mono'))), [`0>0@${SQ}`, `1>0@${SQ}`])
  assert.deepEqual(routeKeys(defaultRouting(std('mono'), std('2.0'))), [`0>0@${SQ}`, `0>1@${SQ}`])
})

test('default routing: 5.1 to stereo folds centre and surrounds, drops LFE', () => {
  const m = defaultRouting(std('5.1'), std('2.0'))
  assert.deepEqual(routeKeys(m), [`0>0@1`, `1>1@1`, `2>0@${SQ}`, `2>1@${SQ}`, `4>0@${SQ}`, `5>1@${SQ}`])
  assert.equal(m.routes.some(r => r.from === 3), false, 'LFE dropped')
})

test('default routing: 7.1 to 5.1 folds the rear pair into Ls/Rs without doubling the level', () => {
  const m = defaultRouting(std('7.1'), std('5.1'))
  // Lss(4) -> Ls(4) at gain 1; Lrs(6) -> Ls(4) at √½ because Ls is already fed; same on the right (Rss 5, Rrs 7 -> Rs 5)
  assert.deepEqual(routeKeys(m), ['0>0@1', '1>1@1', '2>2@1', '3>3@1', '4>4@1', '5>5@1', `6>4@${SQ}`, `7>5@${SQ}`])
  const sumToLs = m.routes.filter(r => r.to === 4).reduce((s, r) => s + r.gain, 0)
  assert.ok(sumToLs <= 1 + Math.SQRT1_2 + 1e-9, `summed left surround gain ${sumToLs} within one fold`)
})

test('default routing: 5.1 to 7.1 feeds the side pair as the rear pair equivalent', () => {
  const m = defaultRouting(std('5.1'), std('7.1'))
  assert.ok(m.routes.some(r => r.from === 4 && r.to === 4 && r.gain === 1), 'Ls -> Lss at gain 1')
  assert.ok(m.routes.some(r => r.from === 5 && r.to === 5 && r.gain === 1), 'Rs -> Rss at gain 1')
  assert.ok(m.routes.some(r => r.from === 3 && r.to === 3 && r.gain === 1), 'LFE -> LFE')
})

test('default routing: height and wide channels fold to their side; LFE kept only where present', () => {
  const to2 = defaultRouting(std('5.1.2'), std('2.0'))
  const near = (g: number, want: number) => Math.abs(g - want) < 1e-9
  assert.ok(to2.routes.some(r => r.from === 6 && r.to === 0 && near(r.gain, Math.SQRT1_2)), 'Ltf -> L')
  assert.ok(to2.routes.some(r => r.from === 7 && r.to === 1 && near(r.gain, Math.SQRT1_2)), 'Rtf -> R')
  const w = defaultRouting(std('9.1.4'), std('5.1'))
  assert.ok(w.routes.some(r => r.from === 8 && r.to === 0 && r.gain === 1), 'Lw -> L at gain 1')
})

test('default routing: discrete channels map by index', () => {
  const d8 = discreteLayout('d8', 'Eight', 8)
  const m = defaultRouting(d8, std('2.0'))
  assert.deepEqual(routeKeys(m), ['0>0@1', '1>1@1'])
  assert.equal(m.sourceCount, 8)
  assert.equal(m.destCount, 2)
  const up = defaultRouting(std('5.1'), discreteLayout('d4', 'Four', 4))
  assert.deepEqual(routeKeys(up), ['0>0@1', '1>1@1', '2>2@1', '3>3@1'])
})

test('routing matrix parse: ranges, duplicates and gain bounds', () => {
  const good = { sourceCount: 2, destCount: 2, routes: [{ from: 0, to: 1, gain: 0.5 }, { from: 1, to: 0, gain: 4 }] }
  assert.deepEqual(parseRoutingMatrix(good), good)
  assert.throws(() => parseRoutingMatrix({ ...good, routes: [{ from: 2, to: 0, gain: 1 }] }), ChannelLayoutError)
  assert.throws(() => parseRoutingMatrix({ ...good, routes: [{ from: 0, to: 2, gain: 1 }] }), ChannelLayoutError)
  assert.throws(() => parseRoutingMatrix({ ...good, routes: [{ from: 0, to: 0, gain: 1 }, { from: 0, to: 0, gain: 1 }] }), /duplicate/)
  assert.throws(() => parseRoutingMatrix({ ...good, routes: [{ from: 0, to: 0, gain: 4.5 }] }), ChannelLayoutError)
  assert.throws(() => parseRoutingMatrix({ ...good, routes: [{ from: 0, to: 0, gain: Number.POSITIVE_INFINITY }] }), ChannelLayoutError)
  assert.throws(() => parseRoutingMatrix({ ...good, sourceCount: 0 }), ChannelLayoutError)
})

test('sample rate value: accepts up to 192 kHz, rejects other values', () => {
  assert.equal(MAX_SAMPLE_RATE_HZ, 192000)
  assert.equal(parseSampleRate(192000), 192000)
  assert.equal(parseSampleRate(44100), 44100)
  assert.throws(() => parseSampleRate(192001), ChannelLayoutError)
  assert.throws(() => parseSampleRate(44100.5), ChannelLayoutError)
  assert.throws(() => parseSampleRate('48000'), ChannelLayoutError)
  assert.throws(() => parseSampleRate(4000), ChannelLayoutError)
})
