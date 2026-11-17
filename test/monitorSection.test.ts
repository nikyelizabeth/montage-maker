import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyMonitorSection,
  DEFAULT_MONITOR_SECTION,
  foldMono,
  pressSolo,
  resolveMonitorOutput,
  resolveSolo,
  soloTapMode,
  type SoloTrack
} from '../src/shared/monitorSection'

const mk = (id: string, o: Partial<SoloTrack> = {}): SoloTrack => ({ id, solo: false, soloSafe: false, mute: false, ...o })

// Parity with native/audio-service/test/monitor_mix_test.cpp testMonitorSection: same input (L 0.5, R 0.1), same expected main-bus values.
test('parity with the C++ monitor section cases (dim -20 dB, mono fold, mute)', () => {
  const apply = (o: ReturnType<typeof resolveMonitorOutput>): [number, number] => applyMonitorSection(0.5, 0.1, o)
  const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-4, `${a} vs ${b}`)
  const base = DEFAULT_MONITOR_SECTION
  const cases: Array<[Partial<typeof base>, number, number]> = [
    [{}, 0.5, 0.1],
    [{ dim: true }, 0.05, 0.01],
    [{ monoCheck: true }, 0.3, 0.3],
    [{ mute: true }, 0, 0]
  ]
  for (const [o, el, er] of cases) {
    const [l, r] = apply(resolveMonitorOutput({ ...base, ...o }, false))
    near(l, el)
    near(r, er)
  }
})

// Parity with monitor_mix_test.cpp testSectionOnPlayback: the section acts on song playback (L 0.3, R -0.2) and, with a
// monitored input (L 0.5, R 0.1) on top of playback (0.2, 0.2), on their sum once.
test('parity with the C++ section-on-playback cases (playback dimmed/muted/mono, input scaled once)', () => {
  const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-5, `${a} vs ${b}`)
  const base = DEFAULT_MONITOR_SECTION
  const cases: Array<[Partial<typeof base>, number, number]> = [
    [{}, 0.3, -0.2],
    [{ dim: true }, 0.03, -0.02],
    [{ mute: true }, 0, 0],
    [{ monoCheck: true }, 0.05, 0.05]
  ]
  for (const [o, el, er] of cases) {
    const [l, r] = applyMonitorSection(0.3, -0.2, resolveMonitorOutput({ ...base, ...o }, false))
    near(l, el)
    near(r, er)
  }
  assert.deepEqual(applyMonitorSection(0.3, -0.2, resolveMonitorOutput(base, false)), [0.3, -0.2], 'default is exact')
  const [l, r] = applyMonitorSection(0.2 + 0.5, 0.2 + 0.1, { gain: 0.5, mono: false })
  near(l, 0.35)
  near(r, 0.15)
})

test('in-place solo mutes others, keeps solo-safe and respects mute', () => {
  const r = resolveSolo([mk('a', { solo: true }), mk('b'), mk('c', { soloSafe: true }), mk('d', { solo: true, mute: true })], {
    mode: 'in-place',
    exclusive: false
  })
  assert.deepEqual(r.map((x) => x.audible), [true, false, true, false])
  assert.ok(r.every((x) => x.soloBus === null))
})

test('no solo leaves the main mix untouched', () => {
  const r = resolveSolo([mk('a'), mk('b', { mute: true })], { mode: 'in-place', exclusive: false })
  assert.deepEqual(r.map((x) => x.audible), [true, false])
})

test('AFL/PFL never change the main mix, they feed the solo bus', () => {
  for (const mode of ['afl', 'pfl'] as const) {
    const r = resolveSolo([mk('a', { solo: true }), mk('b')], { mode, exclusive: false })
    assert.deepEqual(r.map((x) => x.audible), [true, true])
    assert.deepEqual(r.map((x) => x.soloBus), [mode, null])
  }
})

test('solo bus resolves to the engine tap wire values and an active solo selects the solo source', () => {
  const r = resolveSolo([mk('a', { solo: true }), mk('b')], { mode: 'pfl', exclusive: false })
  assert.deepEqual(r.map((x) => soloTapMode(x.soloBus)), [2, 0])
  assert.equal(soloTapMode('afl'), 1)
  assert.equal(soloTapMode(null), 0)
  assert.equal(resolveMonitorOutput(DEFAULT_MONITOR_SECTION, r.some((x) => x.soloBus !== null)).source, 'solo')
})

test('exclusive solo clears the others; latch toggles; momentary holds', () => {
  let t = [mk('a', { solo: true }), mk('b')]
  t = pressSolo(t, 'b', { exclusive: true }, 'toggle')
  assert.deepEqual(t.map((x) => x.solo), [false, true])
  t = pressSolo(t, 'a', { exclusive: false }, 'toggle')
  assert.deepEqual(t.map((x) => x.solo), [true, true])
  t = pressSolo(t, 'a', { exclusive: false }, 'toggle')
  assert.deepEqual(t.map((x) => x.solo), [false, true])
  t = pressSolo(t, 'a', { exclusive: false }, 'down')
  t = pressSolo(t, 'a', { exclusive: false }, 'up')
  assert.deepEqual(t.map((x) => x.solo), [false, true])
  assert.deepEqual(pressSolo(t, 'zz', { exclusive: true }, 'toggle').map((x) => x.solo), [false, true])
})

test('monitor section: trim per set, dim, mute, solo override, mono', () => {
  const base = { ...DEFAULT_MONITOR_SECTION, trimDb: { main: 0, alt: -6 } }
  assert.equal(resolveMonitorOutput(base, false).gain, 1)
  const alt = resolveMonitorOutput({ ...base, speakers: 'alt' }, false)
  assert.ok(Math.abs(alt.gain - Math.pow(10, -6 / 20)) < 1e-9)
  const dim = resolveMonitorOutput({ ...base, dim: true }, false)
  assert.ok(Math.abs(dim.gain - 0.1) < 1e-9)
  assert.equal(resolveMonitorOutput({ ...base, mute: true, dim: true }, false).gain, 0)
  assert.equal(resolveMonitorOutput({ ...base, source: 'cue' }, false).source, 'cue')
  assert.equal(resolveMonitorOutput({ ...base, source: 'cue' }, true).source, 'solo')
  assert.equal(resolveMonitorOutput({ ...base, monoCheck: true }, false).mono, true)
  assert.equal(resolveMonitorOutput({ ...base, trimDb: { main: NaN, alt: 0 } }, false).gain, 1)
  assert.deepEqual(foldMono(1, -1, true), [0, 0])
  assert.deepEqual(foldMono(1, 0.5, false), [1, 0.5])
})
