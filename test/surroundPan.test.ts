import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AUTOMATION_PROPS, SURROUND_AUTOMATION_PROPS, automationRange, isSurroundAutomationProp,
} from '../src/shared/music/automation'
import { busFormatLayout, type BusFormatId } from '../src/shared/music/busFormat'
import {
  DEFAULT_SURROUND_PAN, SURROUND_PAN_FORMATS, SURROUND_PAN_PARAMS, SURROUND_PAN_RANGES, SurroundPanError, applySurroundPan,
  parseSurroundPan, planSpatialProcessing, surroundPanApplies, surroundPanFromNorm, surroundPanMatrix, surroundPannerLayout,
  surroundPanToNorm, surroundPanWithLanes, type SpatialTrackInput, type SurroundPan, type SurroundPanFormat,
} from '../src/shared/music/surroundPan'

const SQ = Math.SQRT1_2
const near = (a: number, b: number, what: string, eps = 1e-9): void => assert.ok(Math.abs(a - b) < eps, `${what}: ${a} != ${b}`)
const roles = (f: BusFormatId): string[] => busFormatLayout(f).channels.map(c => (c.kind === 'speaker' ? c.role : '#'))
const pan = (over: Partial<SurroundPan> = {}): SurroundPan => ({ ...DEFAULT_SURROUND_PAN, ...over })

/** Mono-source gains by role. */
function gainsByRole(f: SurroundPanFormat, p: SurroundPan, from = 0, sources: 1 | 2 = 1): Record<string, number> {
  const m = surroundPanMatrix(f, p, sources)
  const r = roles(f)
  const out: Record<string, number> = {}
  for (let to = 0; to < m.destCount; to++) out[r[to]] = m.gains[to * sources + from]
  return out
}

function expectOnly(g: Record<string, number>, expected: Record<string, number>, what: string): void {
  for (const [role, v] of Object.entries(g)) near(v, expected[role] ?? 0, `${what} ${role}`)
}

test('panner layouts: rings sorted by azimuth, LFE apart, heights only on 7.1.4', () => {
  const ring = (f: SurroundPanFormat, k: 'ear' | 'height'): string[] => surroundPannerLayout(f)[k].map(s => s.role)
  assert.deepEqual([...SURROUND_PAN_FORMATS], ['lcr', '5.1', '7.1', '7.1.4'])
  assert.deepEqual(ring('lcr', 'ear'), ['R', 'C', 'L'])
  assert.equal(surroundPannerLayout('lcr').lfe, -1)
  assert.deepEqual(ring('5.1', 'ear'), ['Rs', 'R', 'C', 'L', 'Ls'])
  assert.equal(surroundPannerLayout('5.1').lfe, 3)
  assert.deepEqual(ring('7.1', 'ear'), ['Rrs', 'Rss', 'R', 'C', 'L', 'Lss', 'Lrs'])
  assert.deepEqual(ring('7.1.4', 'height'), ['Rtb', 'Rtf', 'Ltf', 'Ltb'])
  assert.equal(surroundPannerLayout('7.1.4').heightElevation, 45)
  assert.equal(surroundPannerLayout('7.1.4').channelCount, 12)
  for (const f of ['lcr', '5.1', '7.1'] as const) assert.deepEqual(ring(f, 'height'), [])
})

test('mono, stereo and unset formats have no panner', () => {
  for (const f of ['mono', '2.0', undefined] as const) assert.equal(surroundPanApplies(f), false)
  for (const f of SURROUND_PAN_FORMATS) assert.equal(surroundPanApplies(f), true)
  assert.throws(() => surroundPannerLayout('2.0' as SurroundPanFormat), SurroundPanError)
})

test('a source on a speaker plays from that speaker only', () => {
  expectOnly(gainsByRole('5.1', pan({ azimuth: 30 })), { L: 1 }, '5.1 az 30')
  expectOnly(gainsByRole('5.1', pan({ azimuth: 0 })), { C: 1 }, '5.1 az 0')
  expectOnly(gainsByRole('5.1', pan({ azimuth: -110 })), { Rs: 1 }, '5.1 az -110')
  expectOnly(gainsByRole('7.1', pan({ azimuth: 150 })), { Lrs: 1 }, '7.1 az 150')
  expectOnly(gainsByRole('7.1.4', pan({ azimuth: 45, elevation: 90 })), { Ltf: 1 }, '7.1.4 top front left')
})

test('between two speakers: constant-power split; behind wraps across ±180', () => {
  expectOnly(gainsByRole('5.1', pan({ azimuth: 15 })), { L: SQ, C: SQ }, '5.1 az 15')
  expectOnly(gainsByRole('5.1', pan({ azimuth: 180 })), { Ls: SQ, Rs: SQ }, '5.1 az 180')
  expectOnly(gainsByRole('5.1', pan({ azimuth: -180 })), { Ls: SQ, Rs: SQ }, '5.1 az -180')
  expectOnly(gainsByRole('lcr', pan({ azimuth: 180 })), { L: SQ, R: SQ }, 'lcr behind')
  expectOnly(gainsByRole('7.1', pan({ azimuth: -120 })), { Rss: SQ, Rrs: SQ }, '7.1 az -120')
  // a third of the way from Rrs (-150) to Rss (-90)
  expectOnly(gainsByRole('7.1', pan({ azimuth: -130 })), { Rrs: Math.cos(Math.PI / 6), Rss: Math.sin(Math.PI / 6) }, '7.1 az -130')
})

test('power is 1 everywhere: every format, azimuth, elevation and spread', () => {
  for (const f of SURROUND_PAN_FORMATS) {
    const lfe = surroundPannerLayout(f).lfe
    for (let az = -180; az <= 180; az += 7.5) {
      for (let el = 0; el <= 90; el += 15) {
        for (let s = 0; s <= 1; s += 0.25) {
          const m = surroundPanMatrix(f, pan({ azimuth: az, elevation: el, spread: s }), 1)
          let p = 0
          m.gains.forEach((g, to) => { assert.ok(g >= 0 && Number.isFinite(g)); if (to !== lfe) p += g * g })
          near(p, 1, `${f} az ${az} el ${el} spread ${s}`)
        }
      }
    }
  }
})

test('elevation moves power to the height ring; layouts without heights ignore it', () => {
  const sum = (g: Record<string, number>, rs: string[]): number => rs.reduce((a, r) => a + g[r] * g[r], 0)
  const heights = ['Ltf', 'Rtf', 'Ltb', 'Rtb']
  const ear = ['L', 'R', 'C', 'Lss', 'Rss', 'Lrs', 'Rrs']
  const top = gainsByRole('7.1.4', pan({ azimuth: 20, elevation: 90 }))
  near(sum(top, ear), 0, 'el 90 ear')
  near(sum(top, heights), 1, 'el 90 heights')
  const half = gainsByRole('7.1.4', pan({ azimuth: 20, elevation: 45 }))
  near(sum(half, ear), 0.5, 'el 45 ear')
  near(sum(half, heights), 0.5, 'el 45 heights')
  assert.deepEqual(surroundPanMatrix('5.1', pan({ azimuth: 40, elevation: 60 }), 1).gains, surroundPanMatrix('5.1', pan({ azimuth: 40 }), 1).gains)
})

test('spread 1 is even over the ring; LFE send is added as is', () => {
  const g = gainsByRole('5.1', pan({ azimuth: 77, spread: 1 }))
  for (const r of ['L', 'R', 'C', 'Ls', 'Rs']) near(g[r], Math.sqrt(1 / 5), `spread ${r}`)
  near(g.LFE, 0, 'no LFE by default')
  near(gainsByRole('5.1', pan({ lfe: 0.5 })).LFE, 0.5, 'mono LFE send')
  near(gainsByRole('5.1', pan({ lfe: 0.5 }), 0, 2).LFE, 0.25, 'stereo LFE send, left input')
  near(gainsByRole('5.1', pan({ lfe: 0.5 }), 1, 2).LFE, 0.25, 'stereo LFE send, right input')
  assert.equal(surroundPanMatrix('lcr', pan({ lfe: 1 }), 1).destCount, 3)
})

test('stereo sources: width places the inputs either side of the azimuth', () => {
  expectOnly(gainsByRole('5.1', pan({ width: 60 }), 0, 2), { L: 1 }, 'left input')
  expectOnly(gainsByRole('5.1', pan({ width: 60 }), 1, 2), { R: 1 }, 'right input')
  expectOnly(gainsByRole('5.1', pan({ width: 0 }), 0, 2), { C: 1 }, 'width 0 left')
  expectOnly(gainsByRole('5.1', pan({ width: 0 }), 1, 2), { C: 1 }, 'width 0 right')
  expectOnly(gainsByRole('5.1', pan({ azimuth: 180, width: 140 }), 0, 2), { Rs: 1 }, 'behind, left input lands right-rear')
  assert.throws(() => surroundPanMatrix('5.1', pan(), 3 as 1), SurroundPanError)
})

test('parseSurroundPan: defaults, ranges and unknown fields', () => {
  assert.deepEqual(parseSurroundPan({}), { ...DEFAULT_SURROUND_PAN })
  assert.deepEqual(parseSurroundPan({ azimuth: -90, lfe: 1 }), { ...DEFAULT_SURROUND_PAN, azimuth: -90, lfe: 1 })
  for (const bad of [null, [], 3, 'x', { azimuth: 181 }, { elevation: -1 }, { spread: 2 }, { width: 181 }, { lfe: Number.NaN }, { azimuth: '0' }, { distance: 1 }]) {
    assert.throws(() => parseSurroundPan(bad), SurroundPanError, JSON.stringify(bad))
  }
})

test('automation lanes are 0..1 and map onto each parameter range', () => {
  for (const p of SURROUND_PAN_PARAMS) {
    const r = SURROUND_PAN_RANGES[p]
    near(surroundPanFromNorm(p, 0), r.min, `${p} min`)
    near(surroundPanFromNorm(p, 1), r.max, `${p} max`)
    near(surroundPanFromNorm(p, surroundPanToNorm(p, (r.min + r.max) / 3)), (r.min + r.max) / 3, `${p} round trip`)
    near(surroundPanFromNorm(p, 5), r.max, `${p} clamps high`)
    near(surroundPanFromNorm(p, Number.NaN), r.min, `${p} NaN`)
  }
  near(surroundPanToNorm('azimuth', 0), 0.5, 'azimuth centre')
  const base = pan({ azimuth: 30, spread: 0.2 })
  assert.deepEqual(surroundPanWithLanes(base, { azimuth: 0, elevation: 1 }), { ...base, azimuth: -180, elevation: 90 })
  assert.deepEqual(base, pan({ azimuth: 30, spread: 0.2 }), 'base is not written')
})

test('applySurroundPan mixes per the matrix and never writes the source', () => {
  const m = surroundPanMatrix('5.1', pan({ azimuth: 15 }), 1)
  const src = [Float32Array.from([1, -0.5, 0])]
  const out = applySurroundPan(m, src)
  assert.deepEqual(src, [Float32Array.from([1, -0.5, 0])])
  assert.equal(out.length, 6)
  near(out[0][0], SQ, 'L', 1e-6)
  near(out[2][1], -0.5 * SQ, 'C', 1e-6)
  assert.deepEqual([...out[4]], [0, 0, 0])
  assert.throws(() => applySurroundPan(m, [src[0], src[0]]), SurroundPanError)
  assert.throws(() => applySurroundPan(surroundPanMatrix('5.1', pan(), 2), [src[0], new Float32Array(2)]), SurroundPanError)
})

test('stereo gate: mono, stereo and unset masters skip spatial processing without reading panner data', () => {
  const poisoned: SpatialTrackInput = { id: 't1', channels: 2 }
  Object.defineProperty(poisoned, 'surroundPan', { enumerable: true, get() { throw new Error('panner data was read on a stereo project') } })
  const tracks: SpatialTrackInput[] = [poisoned, { id: 't2', channels: 1, surroundPan: { azimuth: 999 } }]
  for (const master of ['2.0', 'mono', undefined] as const) assert.deepEqual(planSpatialProcessing(master, tracks), { spatial: false })
})

test('surround master: one matrix per track, defaults for missing data, invalid data listed and defaulted', () => {
  const plan = planSpatialProcessing('5.1', [
    { id: 'a', channels: 1, surroundPan: { azimuth: 30 } },
    { id: 'b', channels: 2 },
    { id: 'c', channels: 1, surroundPan: { azimuth: 999 } },
  ])
  assert.ok(plan.spatial)
  if (!plan.spatial) return
  assert.equal(plan.format, '5.1')
  assert.deepEqual(plan.invalid, ['c'])
  assert.deepEqual([...plan.matrices.keys()], ['a', 'b', 'c'])
  assert.deepEqual(plan.matrices.get('a')!.gains, surroundPanMatrix('5.1', pan({ azimuth: 30 }), 1).gains)
  assert.deepEqual(plan.matrices.get('b')!.gains, surroundPanMatrix('5.1', pan(), 2).gains)
  assert.deepEqual(plan.matrices.get('c')!.gains, surroundPanMatrix('5.1', pan(), 1).gains)
})

test('surround automation props: five ids in AUTOMATION_PROPS, ranges 0..1', () => {
  assert.deepEqual([...SURROUND_AUTOMATION_PROPS], [
    'surroundAzimuth', 'surroundElevation', 'surroundSpread', 'surroundWidth', 'surroundLfe',
  ])
  for (const p of SURROUND_AUTOMATION_PROPS) {
    assert.ok((AUTOMATION_PROPS as readonly string[]).includes(p), p)
    assert.equal(isSurroundAutomationProp(p), true)
    assert.deepEqual(automationRange(p), { min: 0, max: 1 })
  }
  assert.equal(isSurroundAutomationProp('pan'), false)
})
