import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyKeys, planPaste } from '../src/shared/montage/keyClipboard'
import type { Keyframe } from '../src/shared/montage/keyframes'
import { copyAutomationPoints, planAutomationPaste } from '../src/shared/music/automationClipboard'
import type { AutomationCurve } from '../src/shared/music/automation'
import { applyMusicCommand, type MusicSection } from '../src/shared/music/model'
import { TempoMap } from '../src/shared/music/timebase'

const SR = 48000
const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const keys: Keyframe[] = [
  { t: 1, v: -6, e: { k: 'linear' } },
  { t: 2.5, v: -12, e: { k: 'inOut' } },
  { t: 4, v: 0, e: { k: 'hold' } }
]

function section(anchor: 'absolute' | 'musical', prop: 'volume' | 'pan' = 'volume'): { s: MusicSection; curve: AutomationCurve } {
  const a = applyMusicCommand(undefined, { op: 'addTrack', id: 't1', name: 'Bass' })
  assert.ok(a.ok)
  const curve: AutomationCurve = { id: 'c1', prop, target: 't1', anchor, points: [{ pos: 0, v: 0, e: { k: 'linear' } }] }
  return { s: { ...a.section, automation: [curve] }, curve }
}

for (const anchor of ['absolute', 'musical'] as const) {
  test(`volume keys of a clip paste onto a ${anchor} track curve and back with equal values`, () => {
    const clip = copyKeys(keys.map((key) => ({ prop: 'volume' as const, key })))!
    const { s, curve } = section(anchor)
    const at = 10 * SR // paste at 10 s
    const plan = planAutomationPaste(clip, curve, at, SR, tempo)
    assert.equal(plan.skipped, 0)
    let cur = s
    for (const c of plan.commands) {
      const r = applyMusicCommand(cur, c)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      cur = r.section
    }
    const pasted = cur.automation![0]
    assert.equal(pasted.points.length, 4, 'the original point at 0 plus three pasted ones')
    // Back: copy the three pasted points and paste on a clip at 2 s.
    const back = copyAutomationPoints(pasted, pasted.points.slice(1).map((p) => p.pos), SR, tempo)!
    const onClip = planPaste(back, 'clip', 30, undefined, 2)
    assert.equal(onClip.skipped, 0)
    assert.deepEqual(onClip.calls.map((c) => c.value), [-6, -12, 0])
    assert.deepEqual(onClip.calls.map((c) => c.e.k), ['linear', 'inOut', 'hold'])
    // Spacing is preserved (1.5 s then 1.5 s) to the millisecond.
    assert.deepEqual(onClip.calls.map((c) => c.t), [2, 3.5, 5])
  })
}

test('a property the curve does not have is skipped and counted; pan keys never reach a video item', () => {
  const clip = copyKeys([
    { prop: 'volume', key: keys[0] },
    { prop: 'x', key: keys[1] }
  ])!
  const { curve } = section('absolute')
  const plan = planAutomationPaste(clip, curve, 0, SR)
  assert.equal(plan.commands.length, 1)
  assert.equal(plan.skipped, 1)
  const pan = section('absolute', 'pan')
  const panClip = copyAutomationPoints(pan.curve, [0], SR)!
  assert.equal(panClip.keys[0].prop, 'pan')
  assert.equal(planPaste(panClip, 'clip', 10, undefined, 0).skipped, 1)
  assert.equal(planAutomationPaste(panClip, pan.curve, SR, SR).commands.length, 1)
})

test('pasting onto an occupied position replaces the point; a musical curve without a tempo map copies nothing', () => {
  const { curve } = section('absolute')
  const clip = copyKeys([{ prop: 'volume', key: { t: 0, v: -3, e: { k: 'linear' } } }])!
  const plan = planAutomationPaste(clip, curve, 0, SR)
  assert.equal(plan.commands[0].op, 'automationSetPoint')
  const musical = section('musical').curve
  assert.equal(copyAutomationPoints(musical, [0], SR), null)
})
