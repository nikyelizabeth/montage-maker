import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { PROTOCOL_VERSION, SURROUND_PROTOCOL, requiredVersion, MULTIBAND_PROTOCOL } from '../src/shared/audioProtocol'
import { SURROUND_AUTOMATION_PROPS, automationRange, validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { buildAutomationSnapshot, snapshotProblem, snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { automationParts, toWireLanes } from '../src/shared/music/automationWire'
import { automationValueText, propLabel } from '../src/shared/music/automationLane'
import { surroundPanFromNorm, surroundPanToNorm, surroundPanWithLanes, DEFAULT_SURROUND_PAN } from '../src/shared/music/surroundPan'

// R12b-surround-lanes: protocol gate (field-level) and surround automation lanes end to end on the TS side.
const section = (master: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, automation: AutomationCurve[] = []): MusicSection =>
  ({
    ...emptyMusicSection(),
    master: { gainDb: 0, ...master },
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra }],
    automation
  }) as unknown as MusicSection
const graphOf = (s: MusicSection): Record<string, unknown> => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true, JSON.stringify(g))
  return JSON.parse(JSON.stringify((g as { value: unknown }).value)) as Record<string, unknown>
}
const curve = (prop: AutomationCurve['prop'], target = 't1'): AutomationCurve => ({
  id: `c-${prop}-${target}`, prop, target, anchor: 'absolute',
  points: [{ pos: 0, v: 210 / 360, e: { k: 'linear' } }, { pos: 48000, v: 150 / 360, e: { k: 'linear' } }]
})

test('protocol: surround needs at least the surround version; stereo graphs need no new protocol', () => {
  assert.ok(SURROUND_PROTOCOL > MULTIBAND_PROTOCOL)
  assert.ok(PROTOCOL_VERSION >= SURROUND_PROTOCOL)
  const stereo = graphOf(section({}, { surroundPan: { azimuth: 30 } }))
  assert.ok(requiredVersion('setGraph', { graph: stereo }) < SURROUND_PROTOCOL, 'stereo graph with stored panner data')
  const wide = graphOf(section({ format: '5.1' }, { surroundPan: { azimuth: 30 } }))
  assert.equal(requiredVersion('setGraph', { graph: wide }), SURROUND_PROTOCOL)
  assert.equal(requiredVersion('setGraph', { graph: { ...wide, tracks: [] } }), SURROUND_PROTOCOL, 'masterFormat alone')
  assert.equal(requiredVersion('setAutomation', { gen: 1, part: 0, parts: 1, lanes: [{ i: 0, track: 't1', kind: 'pan', pts: [0, 0, 0] }] }) < SURROUND_PROTOCOL, true)
  assert.equal(requiredVersion('setAutomation', { gen: 1, part: 0, parts: 1, lanes: [{ i: 0, track: 't1', kind: 'surroundAzimuth', pts: [0, 0.5, 0] }] }), SURROUND_PROTOCOL)
})

test('lanes: props are automatable 0..1, compile into snapshot kinds and pass the wire checks', () => {
  for (const p of SURROUND_AUTOMATION_PROPS) assert.deepEqual(automationRange(p), { min: 0, max: 1 })
  const curves = SURROUND_AUTOMATION_PROPS.map((p) => curve(p))
  validateAutomation(curves)
  const s = section({ format: '5.1' }, {}, curves)
  const snap = buildAutomationSnapshot(s, { gen: 4 })
  assert.deepEqual(snap.lanes.map((l) => l.kind), [...SURROUND_AUTOMATION_PROPS])
  assert.equal(snapshotProblem(snap), null)
  assert.deepEqual(snap.lanes[0].pts, [0, 210 / 360, 0, 48000, 150 / 360, 0])
  const wire = toWireLanes(snap, () => null)
  assert.equal(wire.dropped, 0)
  const parts = automationParts(snap.gen, wire.lanes)
  assert.ok(parts && parts.length === 1)
  assert.equal(requiredVersion('setAutomation', parts[0] as unknown as Record<string, unknown>), SURROUND_PROTOCOL)
  // out of range refused
  assert.equal(snapshotProblem({ gen: 1, lanes: [{ track: 't1', kind: 'surroundLfe', pts: [0, 1.5, 0] }] }), 'point value is out of range')
})

test('lanes: a master surround lane is never sent', () => {
  const snap = buildAutomationSnapshot(section({ format: '5.1' }, {}, [curve('surroundAzimuth', 'master')]), { gen: 1 })
  assert.equal(snap.lanes.length, 0)
})

test('lanes: azimuth L -> R reference (linear in degrees, through the front) and labels', () => {
  const pts = [0, surroundPanToNorm('azimuth', 30), 0, 48000, surroundPanToNorm('azimuth', -30), 0]
  const at = (s: number): number => surroundPanWithLanes(DEFAULT_SURROUND_PAN, { azimuth: snapshotValueAt(pts, s) }).azimuth
  assert.ok(Math.abs(at(0) - 30) < 1e-9 && Math.abs(at(24000)) < 1e-9 && Math.abs(at(48000) + 30) < 1e-9)
  assert.equal(propLabel('surroundAzimuth'), 'Surround angle')
  assert.equal(propLabel('surroundLfe'), 'Surround LFE send')
  assert.equal(automationValueText('surroundAzimuth', surroundPanToNorm('azimuth', -110)), '-110°')
  assert.equal(automationValueText('surroundSpread', 0.25), '25%')
  assert.equal(surroundPanFromNorm('width', 1), 180)
})
