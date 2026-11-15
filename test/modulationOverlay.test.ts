// EP-2 finish cp3: a modulated parameter's automation lane shows the curve that plays (the same applyModulation fold the
// engine is given) as a read-only overlay, with a "Modulated by <name>" chip.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { valueToY } from '../src/shared/music/automationLane'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { applyModulation, modulatedByText, modulationOverlays, type Modulator } from '../src/shared/music/modulation'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

function project(mods: Modulator[]): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 't1', name: 'Bass' })
  s = must(s, { op: 'addTrack', id: 't2', name: 'Keys' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 4 * SR, enabled: true } })
  // a pan lane on each track: t1's is modulated, t2's is not
  s = must(s, { op: 'automationAddPoint', curveId: 'pan1', pos: 0, v: 0, e: { k: 'linear' }, create: { target: 't1', prop: 'pan', anchor: 'absolute' } })
  s = must(s, { op: 'automationAddPoint', curveId: 'pan2', pos: 0, v: 0.5, e: { k: 'linear' }, create: { target: 't2', prop: 'pan', anchor: 'absolute' } })
  return must(s, { op: 'setModulation', modulators: mods })
}

const lfo = (id: string, name: string, extra: Partial<Modulator> = {}): Modulator =>
  ({ id, name, kind: 'lfo', bipolar: true, shape: 'square', rateHz: 1, targets: [{ track: 't1', prop: 'pan', depth: 0.5 }], ...extra })

test('overlay: only the modulated lane, the same curve the engine plays, named by its playing modulators', () => {
  const s = project([lfo('a', 'Wobble'), lfo('b', 'Off one', { enabled: false }), lfo('c', 'Drift', { shape: 'sine', rateHz: 0.25 })])
  const o = modulationOverlays(s)
  assert.deepEqual([...o.keys()], ['pan1'])
  assert.deepEqual(o.get('pan1')!.names, ['Wobble', 'Drift'])
  const played = applyModulation(s).automation!.find((c) => c.id === 'pan1')!
  assert.deepEqual(o.get('pan1')!.curve, played)
  // the project lane itself is unchanged (read-only overlay)
  assert.deepEqual(s.automation!.find((c) => c.id === 'pan1')!.points.map((p) => p.v), [0])
  assert.equal(modulationOverlays(project([lfo('b', 'Off one', { enabled: false })])).size, 0)
})

test('chip text', () => {
  assert.equal(modulatedByText(['A']), 'Modulated by A')
  assert.equal(modulatedByText(['A', 'B']), 'Modulated by A and B')
  assert.equal(modulatedByText(['A', 'B', 'C']), 'Modulated by A, B and C')
  assert.equal(modulatedByText(['A', 'B', 'C', 'D']), 'Modulated by A, B and 2 more')
})

test('the lane renders the overlay over its own line, and the chip', async () => {
  const s = project([lfo('a', 'Wobble')])
  const ov = modulationOverlays(s).get('pan1')!
  const { overlayLine, ModulationOverlayLine, ModulationChip } = await import('../src/renderer/src/components/music/modulationOverlay')
  const { AutomationLane } = await import('../src/renderer/src/components/music/AutomationLane')
  const lane = s.automation!.find((c) => c.id === 'pan1')!
  const W = 400
  const H = 40
  const pps = 100 // 4 s across the lane
  const markup = html(h(AutomationLane, { curve: lane, trackName: 'Bass', sr: SR, pps, width: W, height: H, tempo: null, onSeek: () => {}, overlay: h(ModulationOverlayLine, { overlay: ov, sr: SR, pps, width: W, height: H }) }))
  assert.match(markup, /data-testid="arr-automation-line"/)
  assert.match(markup, /data-testid="mod-overlay-line"/)
  assert.ok(markup.indexOf('arr-automation-line') < markup.indexOf('mod-overlay-line'), 'drawn over the lane line')
  // square LFO at 1 Hz, bipolar, depth 0.5 around pan 0 (= 0.5 normalised): +1 (hard right) for the first half second, then -1
  const pts = overlayLine(ov, SR, pps, W, H)
  const yAt = (x: number): number => pts.find((p) => p.x === x)!.y
  assert.equal(yAt(10), valueToY('pan', 1, H))
  assert.equal(yAt(60), valueToY('pan', -1, H))
  assert.equal(yAt(110), valueToY('pan', 1, H))
  assert.equal(pts[pts.length - 1].x, W)
  const chip = html(h(ModulationChip, { names: ov.names }))
  assert.match(chip, /data-testid="mod-overlay-chip"/)
  assert.match(chip, />Modulated by Wobble</)
})
