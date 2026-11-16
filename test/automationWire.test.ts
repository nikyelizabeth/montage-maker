import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AutomationStager, automationParts, toWireLanes, wireKey, wireLanesProblem, type WireLane
} from '../src/shared/music/automationWire'
import { MAX_JSON_BYTES, requiredVersion, validateRequest, AUTOMATION_PROTOCOL, PROTOCOL_VERSION } from '../src/shared/audioProtocol'
import { SNAPSHOT_CAPS } from '../src/shared/music/automationSnapshot'
import { AudioEngineSession } from '../src/main/audioEngine'

const ramp = (n: number, step = 64, v0 = -60, v1 = 6): number[] => {
  const pts: number[] = []
  for (let k = 0; k < n; k++) pts.push(k * step, (v0 + ((v1 - v0) * k) / Math.max(1, n - 1)) * 0.9991234567, k % 7 === 0 ? 1 : 0)
  return pts
}

test('toWireLanes maps master and plugin slots to engine addresses, drops slots that do not run', () => {
  const snap = {
    gen: 3,
    lanes: [
      { track: 'master', kind: 'volume' as const, pts: [0, -3, 0] },
      { track: 't1', kind: 'pluginMix' as const, slot: 's1', pts: [0, 0.5, 0] },
      { track: 't1', kind: 'pluginParam' as const, slot: 'gone', param: 7, pts: [0, 0.5, 0] }
    ]
  }
  const w = toWireLanes(snap, (chain, slot) => (chain === 't1' && slot === 's1' ? 2 : null))
  assert.equal(w.dropped, 1)
  assert.deepEqual(w.lanes.map((l) => [l.i, l.track, l.kind, l.pos]), [[0, '@master', 'volume', undefined], [1, 't1', 'pluginMix', 2]])
  assert.equal(wireLanesProblem(w.lanes), null)
  assert.equal(wireLanesProblem([...w.lanes, { ...w.lanes[1], i: 2 }]), 'duplicate lane')
})

test('automationParts: every part fits one JSON frame, reassembly gives the same lanes (split lanes included)', () => {
  const lanes: WireLane[] = [
    { i: 0, track: 't1', kind: 'volume', pts: ramp(9000) },
    { i: 1, track: 't2', kind: 'pan', pts: [0, -1, 0, 4800, 1, 0] },
    { i: 2, track: '@master', kind: 'pluginMix', pos: 0, pts: ramp(5000, 3, 0, 1) }
  ]
  const parts = automationParts(5, lanes)
  assert.ok(parts && parts.length > 2, 'big lanes are split')
  const st = new AutomationStager()
  let done: WireLane[] | null = null
  for (const p of parts) {
    const req = { type: 'setAutomation', id: 9, ...p }
    assert.ok(JSON.stringify(req).length < MAX_JSON_BYTES, `part ${p.part} is ${JSON.stringify(req).length} bytes`)
    const v = validateRequest(req)
    assert.equal(v.ok, true, `part ${p.part} validates: ${JSON.stringify(v).slice(0, 200)}`)
    const r = st.add(p)
    if (r !== 'more') { assert.ok('lanes' in r, JSON.stringify(r)); done = r.lanes }
  }
  assert.deepEqual(done, lanes)
  assert.equal(wireKey(done!), wireKey(lanes))
})

test('stager refuses out-of-order parts, changed headers and too many points; a new part 0 starts over', () => {
  const lanes: WireLane[] = [{ i: 0, track: 't1', kind: 'volume', pts: ramp(9000) }]
  const parts = automationParts(1, lanes)!
  const st = new AutomationStager()
  assert.equal(st.add(parts[0]), 'more')
  assert.deepEqual(st.add(parts[2]), { error: 'automation part out of order' })
  assert.deepEqual(st.add(parts[1]), { error: 'automation part out of order' }, 'the staging was dropped')
  assert.equal(st.add(parts[0]), 'more')
  assert.deepEqual(st.add({ ...parts[1], lanes: [{ ...parts[1].lanes[0], track: 't2' }] }), { error: 'lane header changed between parts' })
  // whole-snapshot rule on commit: samples must keep increasing across parts
  const bad = automationParts(2, [{ i: 0, track: 't1', kind: 'volume', pts: [...ramp(9000), 0, 0, 0] }])!
  let last: unknown = null
  for (const p of bad) last = st.add(p)
  assert.deepEqual(last, { error: 'point samples must be whole and increasing' })
  // the total point cap is enforced while staging
  const many: WireLane[] = []
  for (let i = 0; i < 5; i++) many.push({ i, track: `t${i}`, kind: 'pan', pts: ramp(SNAPSHOT_CAPS.pointsPerLane, 2, -1, 1) })
  const big = automationParts(3, many)!
  let r: unknown = 'more'
  for (const p of big) { r = st.add(p); if (r !== 'more') break }
  assert.deepEqual(r, { error: 'too many points' })
})

test('setAutomation request validation (protocol 20): invalid and oversize parts refused', () => {
  assert.ok(PROTOCOL_VERSION >= 35) // not pinned to the latest. 35 multiband kind 16; 34 follower insert / master targets; 33 audio follower; 32 de-esser; 31 sidechain key; 30 strip stereo mode; 29 measureSweep; 28 convolution reverb user IR; 27 convolution reverb; 26 midiOutputSystem; 25 saturation/utility; 24 tempo map; 23 3589c parametricEq; 22 MX-2b; 21 DAW-G2; setAutomation itself needs 20
  assert.equal(requiredVersion('setAutomation'), AUTOMATION_PROTOCOL)
  const ok = { type: 'setAutomation', id: 1, gen: 1, part: 0, parts: 1, lanes: [{ i: 0, track: 't', kind: 'pan', pts: [0, 0.5, 0] }] }
  assert.equal(validateRequest(ok).ok, true)
  const cases: Array<[Record<string, unknown>, string]> = [
    [{ ...ok, part: 1 }, 'part is invalid'],
    [{ ...ok, gen: -1 }, 'gen is invalid'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pan', pts: [0, 2, 0] }] }, 'point value is out of range'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pluginMix', pts: [0, 0.5, 0] }] }, 'lane position is invalid'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pluginMix', pos: 4, pts: [0, 0.5, 0] }] }, 'lane position is invalid'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pan', pts: [0.5, 0, 0] }] }, 'point samples must be whole and increasing'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pan', pts: [0, 0, 2] }] }, 'point hold flag is invalid'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pan', pts: [0, 0, 0], path: 'C:/x' }] }, 'unknown lane field path'],
    [{ ...ok, lanes: [{ i: 0, track: 't', kind: 'pan', pts: new Array(3 * (SNAPSHOT_CAPS.pointsPerLane + 1)).fill(0) }] }, 'nesting too deep|lane points are invalid']  ]
  for (const [m, err] of cases) {
    const r = validateRequest(m)
    assert.equal(r.ok, false)
    assert.match((r as { error: string }).error, new RegExp(err), JSON.stringify(m).slice(0, 80))
  }
})

test('engine session: throttled, deduplicated, never interleaves two streams, re-sends after a restart', async () => {
  const sent: Array<Record<string, unknown>> = []
  const ready: Array<() => void> = []
  const svc = {
    status: 'ready',
    addReadyListener: (f: () => void) => ready.push(f),
    addEventListener: () => undefined,
    request: async (m: Record<string, unknown>) => { sent.push(m); await new Promise((r) => setTimeout(r, 1)); return { type: 'reply', id: 0, ok: true, result: {} } }
  }
  const s = new AudioEngineSession(svc as never)
  const a: WireLane[] = [{ i: 0, track: 't1', kind: 'volume', pts: [0, -6, 0, 48000, 0, 0] }]
  const b: WireLane[] = [{ i: 0, track: 't1', kind: 'volume', pts: [0, -3, 0] }]
  s.queueAutomation(a)
  s.queueAutomation(b) // within the interval: only the newest is sent
  await new Promise((r) => setTimeout(r, 30))
  await s.flushAutomation()
  assert.deepEqual(sent.map((m) => (m['lanes'] as WireLane[])[0].pts), [b[0].pts])
  s.queueAutomation(b) // unchanged: skipped
  await s.flushAutomation()
  assert.equal(sent.length, 1)
  await s.rebuild() // no graph yet: the rebuild sends nothing
  assert.equal(sent.length, 1)
  await s.setGraph({ tracks: [] })
  sent.length = 0
  await s.rebuild()
  assert.deepEqual(sent.map((m) => m['type']), ['setGraph', 'setAutomation'], 'a fresh service gets the automation again')
  assert.equal(s.lastAutomationError, null)
})
