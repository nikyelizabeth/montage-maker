// Multiband compressor (insert type 16): the shared table and protocol, the editor model (crossovers the engine uses, controls
// that apply to the band count) and the editor in jsdom (band drawing, unused bands hidden, one change per edit, live meter).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => stub })
;(dom.window as unknown as Record<string, unknown>).api = stub

const { createRoot } = await import('react-dom/client')
const { InsertEditor } = await import('../src/renderer/src/components/music/fx/InsertEditor')
const { FxVisual } = await import('../src/renderer/src/components/music/fx/FxVisual')
const mb = await import('../src/renderer/src/components/music/fx/multibandModel')
const ai = await import('../src/shared/audioInserts')
const proto = await import('../src/shared/audioProtocol')
const { MAX_INSERT_KIND } = await import('../src/shared/audioGraph')
const { stripChips } = await import('../src/shared/mixerView')
type Ins = import('../src/shared/audioInserts').MusicInsert
type Change = import('../src/renderer/src/components/music/fx/InsertEditor').InsertChange

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const q = (sel: string): HTMLElement[] => [...host.querySelectorAll(sel)] as HTMLElement[]

function mount(ins: Ins): { change: Change; label: string }[] {
  const changes: { change: Change; label: string }[] = []
  act(() => root.render(h(InsertEditor, {
    ins, owner: 'Mix bus', presets: null as never,
    onChange: (change: Change, label: string) => { changes.push({ change, label }) },
    onShowLane: () => null,
    hasLane: () => false
  }, h(FxVisual, { ins }))))
  return changes
}

test('multiband: wire id 16, 32 parameters in native order, look-ahead and band count are choices', () => {
  assert.equal(ai.INSERT_TYPE_ID.multiband, 16)
  assert.ok(MAX_INSERT_KIND >= 16, 'multiband is a known kind (17 = hardware insert came later)')
  const t = ai.INSERT_PARAMS.multiband
  assert.equal(t.length, ai.MAX_INSERT_PARAMS)
  assert.deepEqual(t.slice(0, 5).map((p) => p.key), ['bands', 'x1', 'x2', 'x3', 'x4'])
  assert.deepEqual(t.slice(ai.mbBandParam(2), ai.mbBandParam(2) + 5).map((p) => p.key), ['b2threshold', 'b2ratio', 'b2attack', 'b2release', 'b2gain'])
  assert.deepEqual(t.slice(30).map((p) => p.key), ['lookahead', 'output'])
  assert.equal(t.find((p) => p.key === 'lookahead')!.automatable, undefined, 'look-ahead changes the latency: not automatable')
  assert.equal(t.find((p) => p.key === 'bands')!.automatable, undefined)
  assert.deepEqual(t.find((p) => p.key === 'lookahead')!.steps, [0, 1, 2, 5, 10])
  assert.equal(ai.DEFAULT_MIX.multiband, 1)
  assert.equal(stripChips({ inserts: [{ type: 'multiband', bypass: false }] })[0]?.label, 'Multi')
})

test('multiband: out-of-range values and off-choice band counts are refused, never clamped', () => {
  const ins = ai.newInsert('m', 'multiband')
  assert.equal(ai.insertProblem(ins), null)
  assert.ok(!ai.changeInsert([ins], 'm', { params: { 0: 6 } }).ok, 'six bands')
  assert.ok(!ai.changeInsert([ins], 'm', { params: { 0: 3.5 } }).ok, 'band count not a choice')
  assert.ok(!ai.changeInsert([ins], 'm', { params: { 30: 3 } }).ok, 'look-ahead not a choice')
  assert.ok(!ai.changeInsert([ins], 'm', { params: { [ai.mbBandParam(1) + 1]: 0.5 } }).ok, 'ratio below 1')
  assert.ok(ai.changeInsert([ins], 'm', { params: { 0: 5, 30: 5 } }).ok)
})

test('multiband presets are valid and are written as preset file version 2', () => {
  const ps = ai.FACTORY_PRESETS.filter((p) => p.type === 'multiband')
  assert.equal(ps.length, 3)
  for (const p of ps) {
    assert.equal(p.params.length, 32, p.name)
    assert.equal(ai.insertProblem(ai.applyPreset('x', p)), null, p.name)
    assert.equal(ai.presetFileVersion(p), 2, p.name)
  }
})

test('protocol: only a request with a multiband needs 35; the validator accepts kind 16 and refuses 18', () => {
  const req = { ...ai.insertRequest('t1', 0, ai.newInsert('m', 'multiband')), id: 1 }
  assert.equal(req.kind, 16)
  assert.equal(proto.requiredVersion('setInsert', req as unknown as Record<string, unknown>), proto.MULTIBAND_PROTOCOL)
  assert.equal(proto.MULTIBAND_PROTOCOL, 35)
  assert.ok(proto.requiredVersion('setInsert', ai.insertRequest('t1', 0, ai.newInsert('c', 'compressor')) as unknown as Record<string, unknown>) < 35)
  assert.equal(proto.validateRequest(req as unknown as Record<string, unknown>).ok, true)
  assert.equal(proto.validateRequest({ ...req, kind: 18 } as unknown as Record<string, unknown>).ok, false)
})

test('editor model: crossovers mirror the engine (ascending, 1.2x apart, below 0.45 x rate) and unused controls', () => {
  const p = ai.defaultParams('multiband')
  assert.equal(mb.mbBandCount(p), 3)
  assert.deepEqual(mb.mbCrossovers(p), [150, 1500])
  const q5 = [...p]; q5[0] = 5; q5[1] = 5000; q5[2] = 200; q5[3] = 200; q5[4] = 30000
  assert.deepEqual(mb.mbCrossovers(q5).map((f) => Math.round(f)), [5000, 6000, 7200, 20000], 'same values as native dsp_test (h)')
  const ins = ai.newInsert('m', 'multiband')
  assert.equal(mb.mbParamUnused(ins, 'x2'), false)
  assert.equal(mb.mbParamUnused(ins, 'x3'), true)
  assert.equal(mb.mbParamUnused(ins, 'b3ratio'), false)
  assert.equal(mb.mbParamUnused(ins, 'b4ratio'), true)
  assert.equal(mb.mbParamUnused(ins, 'lookahead'), false)
  assert.equal(mb.mbParamUnused(ai.newInsert('c', 'compressor'), 'x3'), false)
  assert.equal(mb.mbReadout(ins), '3 bands: 20 Hz–150 Hz 2:1, 150 Hz–1.5 kHz 2:1, 1.5 kHz–20 kHz 2:1')
})

test('editor: 3 bands show 2 crossovers and 3 bands of controls; 5 bands show all; one change per edit', () => {
  const ins = ai.newInsert('m', 'multiband')
  let changes = mount(ins)
  const keys = (): string[] => q('[data-testid="fx-param"]').map((p) => p.getAttribute('data-key')!)
  assert.ok(keys().includes('x2') && !keys().includes('x3') && keys().includes('b3gain') && !keys().includes('b4threshold'))
  assert.equal(keys().length, 1 + 2 + 15 + 2)
  assert.equal(q('[data-testid="fx-mb-bands"]')[0]?.getAttribute('data-bands'), '3')
  assert.equal(q('[data-testid="fx-mb-crossover"]').length, 2)
  const seg = q('[data-testid="fx-param"][data-key="bands"] [role="tab"]')
  assert.deepEqual(seg.map((b) => b.textContent), ['3', '4', '5'])
  act(() => seg[2]!.click())
  assert.deepEqual(changes.map((c) => c.change), [{ params: { 0: 5 } }])
  const five = ai.changeInsert([ins], 'm', changes[0]!.change)
  assert.ok(five.ok)
  if (!five.ok) return
  changes = mount(five.chain[0]!)
  assert.equal(keys().length, 1 + 4 + 25 + 2)
  assert.equal(q('[data-testid="fx-mb-crossover"]').length, 4)
  assert.equal(changes.length, 0)
})

test('multiband layout: general row, crossovers row, one "Band n" row each (short labels); drawing labels its axis and crossovers', () => {
  const ins = ai.newInsert('m', 'multiband')
  const rows = mb.mbParamRows({ params: ai.fullParams('multiband', ins.params).map((v, i) => (i === 0 ? 4 : v)) })
  assert.deepEqual(rows.crossovers.map((r) => r.label), ['Bands 1–2', 'Bands 2–3', 'Bands 3–4'])
  assert.deepEqual(rows.bands.map((b) => b.n), [1, 2, 3, 4])
  assert.deepEqual(rows.bands[1]!.controls.map((c) => c.label), ['Threshold', 'Ratio', 'Attack', 'Release', 'Gain'])
  assert.deepEqual(rows.bands[1]!.controls.map((c) => ai.INSERT_PARAMS.multiband[c.k]!.key), ['b2threshold', 'b2ratio', 'b2attack', 'b2release', 'b2gain'])
  assert.deepEqual(rows.general.map((k) => ai.INSERT_PARAMS.multiband[k]!.key), ['bands', 'lookahead', 'output'])
  mount(ins)
  const groups = q('[data-testid="fx-mb-params"] > [role="group"]')
  assert.deepEqual(groups.map((g) => g.getAttribute('data-row')), ['general', 'crossovers', 'band1', 'band2', 'band3'])
  const keysIn = (g: HTMLElement): string[] => [...g.querySelectorAll('[data-testid="fx-param"]')].map((p) => p.getAttribute('data-key')!)
  assert.deepEqual(keysIn(groups[1]!), ['x1', 'x2'])
  assert.deepEqual(keysIn(groups[3]!), ['b2threshold', 'b2ratio', 'b2attack', 'b2release', 'b2gain'])
  assert.ok(keysIn(groups[2]!).every((k) => !k.startsWith('x')), 'no crossover in a band row')
  assert.equal(groups[3]!.querySelector('.fx-mb-head')?.textContent, 'Band 2')
  assert.ok(groups[0]!.querySelector('[data-testid="fx-mix"]'), 'dry/wet in the general row')
  act(() => root.render(h(FxVisual, { ins, grDb: null })))
  assert.deepEqual(q('[data-testid="fx-mb-tick"]').map((t) => t.textContent), ['100 Hz', '1 kHz', '10 kHz'])
  assert.deepEqual(q('[data-testid="fx-mb-crossover-label"]').map((t) => t.textContent), ['150 Hz', '1.5 kHz'])
  // UIREVIEW: crossover lines end above the axis tick labels (150 Hz / 1.5 kHz sit right next to the 100 Hz / 1 kHz ticks)
  const tickTop = Math.min(...q('[data-testid="fx-mb-tick"]').map((t) => Number(t.getAttribute('y')))) - 9
  assert.ok(q('[data-testid="fx-mb-crossover"]').every((l) => Number(l.getAttribute('y2')) <= tickTop), 'crossover lines clear the tick labels')
  assert.equal(q('[data-testid="fx-mb-side"] [data-testid="fx-gr"]').length, 1, 'the meter sits in the fixed side column')
})

test('multiband drawing: live gain-reduction meter like the compressor, look-ahead noted', () => {
  const ins = { ...ai.newInsert('m', 'multiband') }
  ins.params = ai.fullParams('multiband', ins.params).map((v, i) => (i === 30 ? 5 : v))
  act(() => root.render(h(FxVisual, { ins, grDb: -3.2 })))
  const gr = q('[data-testid="fx-gr"]')
  assert.equal(gr.length, 1)
  assert.equal(gr[0]!.getAttribute('data-live'), 'true')
  assert.match(q('[data-testid="fx-mb-bands"]')[0]!.getAttribute('aria-label')!, /look-ahead 5 ms/)
})
