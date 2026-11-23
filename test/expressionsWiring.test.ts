// EXPRb cp1/2/4: expression bindings persisted on the music section, evaluated by the one function Preview and export share
// (`pictureModulation` -> `withExpressions`), audio() driven by a modulator envelope, broken text falls back, bad lists refused.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setExprBindings, withExpressions, readExprBindings } from '../src/shared/expressions'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { Modulator } from '../src/shared/music/modulation'
import { defaultSync } from '../src/shared/music/timebase'
import { prepareVisualModulation } from '../src/shared/music/visualModulation'
import { pictureModulation } from '../src/shared/music/visualModTrack'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const step: Modulator = { id: 'st', name: 'Steps', kind: 'step', bipolar: false, steps: [0, 1], stepBeats: 1, targets: [] }
function song(exprs: Array<{ id: string; target: string; source: string; enabled: boolean }>): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 4 * SR, enabled: true } })
  s = must(s, { op: 'setModulation', modulators: [step] })
  return must(s, setExprBindings(exprs, 'Edit expression'))
}
const fps = { num: 25, den: 1 }
const at = (s: MusicSection, frame: number) => {
  const sync = defaultSync()
  return withExpressions(prepareVisualModulation(s, fps, sync), s, fps, sync).at(frame)
}

test('expression persists on the section, is read back, and an empty list removes the key', () => {
  const s = song([{ id: 'e1', target: 'p1.opacity', source: '0.25', enabled: true }])
  assert.equal(readExprBindings(s).length, 1)
  const cleared = must(s, setExprBindings([], 'Remove expression'))
  assert.equal('exprBindings' in cleared, false)
})

test('invalid lists are refused (bad target, duplicate id, too long, not boolean)', () => {
  const base = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  const bad = (b: unknown[]) => assert.equal(applyMusicCommand(base, { op: 'setExprBindings', bindings: b } as MusicCommand).ok, false)
  bad([{ id: 'a', target: 'p1.nope', source: '1', enabled: true }])
  bad([{ id: 'a', target: 'p1.opacity', source: '1', enabled: true }, { id: 'a', target: 'p1.scale', source: '1', enabled: true }])
  bad([{ id: 'a', target: 'p1.opacity', source: 'x'.repeat(1001), enabled: true }])
  bad([{ id: 'a', target: 'p1.opacity', source: '1', enabled: 'yes' }])
})

test('expression value is the property value, clamped to its range; disabled / broken fall back to the base', () => {
  const s = song([
    { id: 'a', target: 'p1.opacity', source: 'value * 0.5', enabled: true },
    { id: 'b', target: 'p1.scale', source: '99', enabled: true },
    { id: 'c', target: 'p1.blur', source: '1 +', enabled: true },
    { id: 'd', target: 'p1.rotation', source: '45', enabled: false }
  ])
  const v = at(s, 3).get('p1')!
  assert.equal(v.opacity, 0.5)
  assert.equal(v.scale, 4)
  assert.equal(v.blur, 0)
  assert.equal(v.rotation, undefined)
})

test('audio(0) follows the first modulator envelope; preview/export share the same keyed tracks', () => {
  const s = song([{ id: 'a', target: 'p1.opacity', source: 'audio(0)', enabled: true }])
  const vals = new Set<number>()
  for (let f = 0; f < 100; f += 5) vals.add(at(s, f).get('p1')!.opacity!)
  assert.ok(vals.has(0) && vals.has(1), `values ${[...vals].join(',')}`)
  // repeatable: same frame, same value; and the exported track map carries the layer
  assert.equal(at(s, 37).get('p1')!.opacity, at(s, 37).get('p1')!.opacity)
  assert.ok(pictureModulation(s, 25, 100).has('p1'))
})

test('time variable uses the frame clock: same on every call', () => {
  const s = song([{ id: 'a', target: 'p1.positionX', source: 'sin(time * pi) * 0.5', enabled: true }])
  assert.ok(Math.abs(at(s, 12).get('p1')!.positionX! - Math.sin((12 / 25) * Math.PI) * 0.5) < 1e-9)
})
