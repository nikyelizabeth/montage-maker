// DAW-E7b cp1: plugin parameter / dry-wet automation lanes. Stable ids (slot id + the plugin's own parameter id), validation,
// and a lane whose plugin is missing is kept through save/reopen, not applied, with a notice.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { automationRange, validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { PLUGIN_LANE_NOTICE, pluginLaneLabel, pluginLaneState } from '../src/shared/music/automationPlugin'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { newSlot } from '../src/shared/plugins/pluginState'
import type { PluginDescription } from '../src/shared/plugins/scan'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: {}, library: { op: async () => ({}) } } }

const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }

function run(s: MusicSection, cmd: MusicCommand): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
function withSlot(): MusicSection {
  let s = run(emptyMusicSection(), { op: 'addTrack', id: 't1', name: 'Bass' })
  s = run(s, { op: 'setPluginSlots', target: 't1', slots: [newSlot('s1', STUB)] })
  return s
}
function reopen(s: MusicSection): MusicSection {
  const r = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(r.status, 'ok', JSON.stringify(r))
  return (r as { section: MusicSection }).section
}
const param = (slot = 's1', id = 4096): MusicCommand => ({ op: 'automationAddPoint', curveId: 'p1', pos: 0, v: 0.25, create: { target: 't1', prop: 'pluginParam', anchor: 'absolute', param: { slot, id } } })

test('plugin lanes: 0..1 range, stable slot + parameter id stored, value clamped', () => {
  assert.deepEqual(automationRange('pluginParam'), { min: 0, max: 1 })
  assert.deepEqual(automationRange('pluginMix'), { min: 0, max: 1 })
  let s = run(withSlot(), param())
  s = run(s, { op: 'automationAddPoint', curveId: 'p1', pos: 48000, v: 7 })
  const c = s.automation!.find((x) => x.id === 'p1')!
  assert.deepEqual(c.param, { slot: 's1', id: 4096 })
  assert.equal(c.points[1].v, 1)
  s = run(s, { op: 'automationAddPoint', curveId: 'm1', pos: 0, v: 0.5, create: { target: 't1', prop: 'pluginMix', anchor: 'musical', param: { slot: 's1' } } })
  assert.equal(pluginLaneState(s, c, [STUB]).applied, true)
  assert.equal(pluginLaneLabel(c, pluginLaneState(s, c).slot, 'Drive'), 'Mirage Stub Gain · Drive')
  assert.equal(pluginLaneLabel(s.automation!.find((x) => x.id === 'm1')!, null), 'Plugin · Dry/wet')
})

test('validation refuses a plugin lane without a slot/id, a dry/wet lane with an id, and a param on a volume lane', () => {
  const pts = [{ pos: 0, v: 0.5, e: { k: 'linear' } }]
  const bad: unknown[] = [
    { id: 'a', prop: 'pluginParam', target: 't1', anchor: 'absolute', points: pts },
    { id: 'a', prop: 'pluginParam', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1' } },
    { id: 'a', prop: 'pluginParam', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1', id: -1 } },
    { id: 'a', prop: 'pluginParam', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1', id: 2 ** 32 } },
    { id: 'a', prop: 'pluginMix', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1', id: 3 } },
    { id: 'a', prop: 'volume', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1' } },
    { id: 'a', prop: 'pluginParam', target: 't1', anchor: 'absolute', points: pts, param: { slot: 's1', id: 1, extra: 1 } }
  ]
  for (const c of bad) assert.throws(() => validateAutomation([c]), Error, JSON.stringify(c))
  assert.equal(applyMusicCommand(withSlot(), { op: 'automationAddPoint', curveId: 'x', pos: 0, v: 0, create: { target: 't1', prop: 'volume', anchor: 'absolute', param: { slot: 's1' } } }).ok, false)
  assert.equal(applyMusicCommand(withSlot(), { op: 'automationAddPoint', curveId: 'x', pos: 0, v: 0, create: { target: 't1', prop: 'pluginParam', anchor: 'absolute' } }).ok, false)
})

test('save and reopen: a lane whose plugin is missing is kept unchanged, not applied, with the notice', async () => {
  let s = run(withSlot(), param())
  // plugin not installed (scan does not list it)
  const reopened = reopen(s)
  const lane = reopened.automation!.find((x) => x.id === 'p1') as AutomationCurve
  assert.deepEqual(lane, s.automation!.find((x) => x.id === 'p1'))
  const missing = pluginLaneState(reopened, lane, [])
  assert.equal(missing.applied, false)
  assert.equal(missing.notice, PLUGIN_LANE_NOTICE.missing('Mirage Stub Gain'))
  // slot removed from the chain: the lane stays in the project, notice changes
  s = run(s, { op: 'setPluginSlots', target: 't1', slots: [] })
  const again = reopen(s)
  assert.ok(again.automation!.some((x) => x.id === 'p1'), 'lane kept after its slot was removed')
  const gone = pluginLaneState(again, again.automation!.find((x) => x.id === 'p1')!, [STUB])
  assert.deepEqual([gone.applied, gone.notice], [false, PLUGIN_LANE_NOTICE.slotGone])
  // the lane is drawn unapplied; the notice is a note in the (sticky) lane header with the full text as name + tooltip
  const { AutomationLane, AutomationLaneNotice } = await import('../src/renderer/src/components/music/AutomationLane')
  const markup = html(h(AutomationLane, { curve: lane, trackName: 'Bass', sr: 48000, pps: 100, width: 400, height: 40, tempo: null, onSeek: () => {}, notice: missing.notice }))
  assert.match(markup, /data-applied="false"/)
  const note = html(h(AutomationLaneNotice, { notice: missing.notice! }))
  assert.match(note, /data-testid="arr-automation-notice"/)
  assert.match(note, /role="note"/)
  assert.match(note, /Not played/)
  assert.ok(note.includes('aria-label="Missing plugin: Mirage Stub Gain. The lane is kept but not played'), note)
  // a volume lane is never affected
  assert.equal(pluginLaneState(again, { id: 'v', prop: 'volume', target: 't1', anchor: 'absolute', points: [] }).applied, true)
})
