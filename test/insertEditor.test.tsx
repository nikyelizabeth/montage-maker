// UI-builtin-fx-editors cp1: the generic built-in effect editor (components/music/fx/InsertEditor.tsx) in jsdom. Every type
// opens with one control per parameter from INSERT_PARAMS; a knob gesture or a list pick is exactly one change (= one
// setInserts command = one undo step) that the chain helpers accept; A/B, reset, presets and "Show automation lane".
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
const { INSERT_PARAMS, INSERT_TYPES, FACTORY_PRESETS, changeInsert, fullParams, newInsert } = await import('../src/shared/audioInserts')
const model = await import('../src/renderer/src/components/music/fx/insertEditorModel')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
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
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const q = (sel: string, el: ParentNode = host) => [...el.querySelectorAll(sel)] as HTMLElement[]
const fire = (el: Element, ev: Event): void => { act(() => { el.dispatchEvent(ev) }) }
const key = (el: Element, type: 'keydown' | 'keyup', k: string): void => fire(el, new dom.window.KeyboardEvent(type, { key: k, bubbles: true }))

interface Harness { changes: { change: Change; label: string }[]; lanes: (string | null)[]; ins: Ins }
function mount(ins: Ins, presets: unknown = null): Harness {
  const hns: Harness = { changes: [], lanes: [], ins }
  act(() => root.render(h(InsertEditor, {
    ins, owner: 'Vocal', presets: presets as never,
    onChange: (change: Change, label: string) => { hns.changes.push({ change, label }) },
    onShowLane: (k: string | null) => { hns.lanes.push(k); return null },
    hasLane: () => false
  })))
  return hns
}

test('every built-in type: one control per parameter, one knob gesture = one valid change', () => {
  for (const type of INSERT_TYPES) {
    const ins = newInsert('i1', type)
    const hns = mount(ins)
    const params = q('[data-testid="fx-param"]')
    assert.equal(params.length, INSERT_PARAMS[type].length, `${type}: one control per parameter`)
    assert.equal(q('[data-testid="fx-mix"]').length, 1, `${type}: dry/wet`)
    params.forEach((p, k) => assert.match(p.textContent ?? '', new RegExp(INSERT_PARAMS[type][k].label.replace(/[()/]/g, '.')), `${type}: label ${k}`))
    const k = INSERT_PARAMS[type].findIndex((s) => !s.steps)
    const dial = q('[role="slider"]', params[k])[0]
    assert.ok(dial, `${type}: knob for ${INSERT_PARAMS[type][k].key}`)
    // a held key repeats keydown; the release ends the gesture
    key(dial, 'keydown', 'ArrowUp'); key(dial, 'keydown', 'ArrowUp'); key(dial, 'keydown', 'PageUp')
    assert.equal(hns.changes.length, 0, `${type}: nothing committed while the key is held`)
    key(dial, 'keyup', 'PageUp')
    assert.equal(hns.changes.length, 1, `${type}: exactly one change per gesture`)
    const { change } = hns.changes[0]
    assert.deepEqual(Object.keys(change.params ?? {}), [String(k)])
    const r = changeInsert([ins], 'i1', change)
    assert.ok(r.ok, `${type}: ${r.ok ? '' : r.reason}`)
    if (r.ok) assert.ok(fullParams(type, r.chain[0].params)[k] > INSERT_PARAMS[type][k].def || INSERT_PARAMS[type][k].def === INSERT_PARAMS[type][k].max, `${type}: value went up`)
  }
})

test('long choices are lists; a pick is one change with a valid step', () => {
  const ins = newInsert('i1', 'gate')
  const hns = mount(ins)
  const sel = q('[data-testid="fx-param"][data-key="lookahead"] select')[0] as HTMLSelectElement
  assert.ok(sel)
  assert.deepEqual([...sel.options].map((o) => o.textContent), ['Off', '0.5 ms', '1 ms', '2 ms', '5 ms', '10 ms'])
  act(() => { sel.value = '2'; sel.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
  assert.equal(hns.changes.length, 1)
  assert.deepEqual(hns.changes[0].change, { params: { 8: 2 } })
  assert.ok(changeInsert([ins], 'i1', hns.changes[0].change).ok)
})

test('modes are segmented controls, on/off choices are switches; each pick is one change', () => {
  const sat = newInsert('i1', 'saturation')
  let hns = mount(sat)
  const seg = q('[data-testid="fx-param"][data-key="mode"] [role="tab"]')
  assert.deepEqual(seg.map((b) => b.textContent), ['Soft clip', 'Tape', 'Tube', 'Hard clip'])
  act(() => seg[2].click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 0: 2 } }])
  assert.deepEqual(q('[data-testid="fx-param"][data-key="oversample"] [role="tab"]').map((b) => b.textContent), ['1x', '2x', '4x'])
  assert.equal(q('[data-testid="fx-param"][data-key="autoGain"] [role="switch"]').length, 1)

  const ut = newInsert('i1', 'utility')
  hns = mount(ut)
  for (const k of ['invertL', 'invertR', 'mono', 'swap', 'dcFilter']) assert.equal(q(`[data-testid="fx-param"][data-key="${k}"] [role="switch"]`).length, 1, `${k} switch`)
  act(() => q('[data-testid="fx-param"][data-key="mono"] [role="switch"]')[0].click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 5: 1 } }])
  assert.ok(changeInsert([ut], 'i1', hns.changes[0].change).ok)

  hns = mount(newInsert('i1', 'limiter'))
  const lm = q('[data-testid="fx-param"][data-key="mode"] [role="tab"]')
  assert.deepEqual(lm.map((b) => b.textContent), ['Sample peak', 'True peak'])
  act(() => lm[1].click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 3: 1 } }])

  hns = mount(newInsert('i1', 'delay'))
  const sync = q('[data-testid="fx-param"][data-key="sync"] [role="switch"]')[0]
  assert.equal(sync.getAttribute('aria-checked'), 'false')
  act(() => sync.click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 4: 1 } }])
  assert.equal(q('[data-testid="fx-param"][data-key="note"] select')[0].querySelectorAll('option').length, 18, 'note values 1/1..1/32 x straight/dotted/triplet')
})

test('FxVisual: transfer curve + empty GR meter, synced time readout, reverb decay', async () => {
  const { FxVisual, syncReadout } = await import('../src/renderer/src/components/music/fx/FxVisual')
  const show = (ins: Ins, props: Record<string, unknown> = {}): void => { act(() => root.render(h(FxVisual, { ins, ...props }))) }
  for (const t of ['compressor', 'gate', 'limiter'] as const) {
    show(newInsert('i1', t))
    assert.equal(q('[data-testid="fx-transfer"]').length, 1, `${t} curve`)
    const gr = q('[data-testid="fx-gr"]')[0]
    assert.equal(gr.hasAttribute('data-live'), false, `${t}: no reading -> no meter`)
    assert.equal(q('meter', gr).length, 0)
  }
  show(newInsert('i1', 'compressor'), { grDb: -4.5 })
  assert.equal(q('[data-testid="fx-gr"] meter')[0].getAttribute('aria-label'), 'Gain reduction 4.5 dB')
  const tp = newInsert('i1', 'limiter')
  tp.params = fullParams('limiter', tp.params).map((v, i) => (i === 3 ? 1 : v))
  show(tp)
  assert.match(q('[data-testid="fx-transfer"]')[0].getAttribute('aria-label') ?? '', /dBTP/)

  const d = newInsert('i1', 'delay')
  assert.equal(syncReadout(d, 120), null, 'unsynced: the Time knob says it')
  d.params = fullParams('delay', d.params).map((v, i) => (i === 4 ? 1 : v)) // sync on, note 1/8
  assert.equal(syncReadout(d, 120), '1/8 = 250 ms at 120 BPM')
  assert.equal(syncReadout(d, null), '1/8: no project tempo, Time is used')
  const ch = newInsert('i1', 'chorus')
  ch.params = fullParams('chorus', ch.params).map((v, i) => (INSERT_PARAMS.chorus[i].key === 'sync' ? 1 : v)) // note 1/1
  assert.equal(syncReadout(ch, 120), '1 cycle per 1/1 = 2.00 s at 120 BPM')
  show(d, { bpm: 120 })
  assert.equal(q('[data-testid="fx-sync"]')[0].textContent, '1/8 = 250 ms at 120 BPM')

  const rv = newInsert('i1', 'reverb')
  show(rv)
  assert.equal(q('[data-testid="fx-decay-none"]').length, 1, 'decay 0: tail follows Size')
  rv.params = fullParams('reverb', rv.params).map((v, i) => (INSERT_PARAMS.reverb[i].key === 'decay' ? 2 : INSERT_PARAMS.reverb[i].key === 'predelay' ? 20 : v))
  show(rv)
  assert.match(q('[data-testid="fx-decay"]')[0].getAttribute('aria-label') ?? '', /20 ms pre-delay, then 60 dB down after 2.00 s/)
})

test('frequency knobs read in Hz/kHz and move on a log scale (like their lanes)', () => {
  const spec = INSERT_PARAMS.parametricEq[1] // band 1 Hz, 20..20000
  assert.equal(model.formatParam(spec, 1000), '1 kHz')
  assert.equal(model.formatParam(spec, 80), '80 Hz')
  assert.equal(model.formatParam(spec, 12500), '12.5 kHz')
  assert.ok(Math.abs(model.knobOf(spec, 632.456) - 0.5) < 1e-3, 'geometric middle at half travel')
  assert.ok(Math.abs(model.valueOfKnob(spec, model.knobOf(spec, 3200)) - 3200) < 1e-6)
  assert.equal(model.formatParam(INSERT_PARAMS.compressor[1], 3), '3:1')
  assert.equal(model.formatParam({ key: 'mix', label: 'Dry/wet', unit: model.MIX_UNIT, min: 0, max: 1, def: 1 }, 0.25), '25 % wet')
})

test('A/B: B starts as a copy (no change), switching back restores A in one change', () => {
  const ins = newInsert('i1', 'compressor')
  let hns = mount(ins)
  fire(q('[data-testid="fx-ab"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.equal(hns.changes.length, 0, 'B = copy of A: nothing to send')
  assert.equal(q('[data-testid="fx-ab"]')[0].getAttribute('aria-pressed'), 'true')
  // edit B: threshold -30
  const b: Ins = { ...ins, params: [-30, ...ins.params.slice(1)] }
  const changes = hns.changes
  act(() => root.render(h(InsertEditor, { ins: b, owner: 'Vocal', presets: null, onChange: (change: Change, label: string) => { changes.push({ change, label }) }, onShowLane: () => null, hasLane: () => false })))
  fire(q('[data-testid="fx-ab"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.equal(changes.length, 1)
  assert.deepEqual(changes[0], { change: { params: { 0: -18 } }, label: 'Compare A/B' })
  hns = mount(b)
  fire(q('[data-testid="fx-reset"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.deepEqual(hns.changes.at(-1), { change: { params: { 0: -18 } }, label: 'Reset Compressor' })
})

test('parameter menu: "Show automation lane" for automatable parameters and dry/wet; reset to default', () => {
  const ins = { ...newInsert('i1', 'parametricEq') }
  const hns = mount(ins)
  const gain = q('[data-testid="fx-param"][data-key="b2gain"]')[0]
  fire(gain, new dom.window.MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }))
  const items = q('[role="menuitem"]', doc.body)
  assert.deepEqual(items.map((i) => i.textContent), ['Show automation lane', 'Reset to default'])
  fire(items[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.deepEqual(hns.lanes, ['b2gain'])
  // keyboard: Shift+F10 on the dry/wet control
  const mix = q('[data-testid="fx-mix"]')[0]
  fire(mix, new dom.window.KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }))
  fire(q('[role="menuitem"]', doc.body)[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.deepEqual(hns.lanes, ['b2gain', null])
  // a mode switch (tempo sync) is not automatable
  mount(newInsert('i1', 'delay'))
  fire(q('[data-testid="fx-param"][data-key="sync"]')[0], new dom.window.MouseEvent('contextmenu', { bubbles: true }))
  assert.equal(q('[role="menuitem"]', doc.body)[0].getAttribute('aria-disabled'), 'true')
  fire(doc.body, new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
})

test('presets: factory + user presets of this type; picking one is one change', async () => {
  const ins = newInsert('i1', 'saturation')
  const user = [{ id: 'u1', name: 'My crunch', type: 'saturation', mix: 0.8, params: [3, 12, 0, 0, 1, 2] }, { id: 'u2', name: 'Other type', type: 'delay', mix: 0.3, params: [100, 0.2, 5000, 0] }]
  const hns = mount(ins, { list: async () => ({ ok: true, user }), save: async () => ({ ok: false, reason: 'x' }), importFile: async () => ({ ok: false, reason: 'x', canceled: true }) })
  await flush()
  fire(q('button[aria-haspopup="menu"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  const labels = q('[role="menuitem"]', doc.body).map((i) => i.textContent)
  const factory = FACTORY_PRESETS.filter((p) => p.type === 'saturation').map((p) => p.name)
  assert.deepEqual(labels, [...factory, 'My crunch', 'Save as preset…', 'Import preset file…'])
  fire(q('[role="menuitem"]', doc.body).find((i) => i.textContent === 'My crunch')!, new dom.window.MouseEvent('click', { bubbles: true }))
  assert.equal(hns.changes.length, 1)
  assert.equal(hns.changes[0].label, 'Preset My crunch')
  assert.ok(changeInsert([ins], 'i1', hns.changes[0].change).ok)
})

test('EQ curve: 6 band nodes + HP/LP handles; keyboard gestures commit once; the curve follows the parameters', async () => {
  const { EqCurve } = await import('../src/renderer/src/components/music/fx/EqCurve')
  const { defaultParams } = await import('../src/shared/audioInserts')
  const commits: { change: Record<number, number>; label: string }[] = []
  const render = (params: number[]): void => act(() => root.render(h(EqCurve, { params, rate: 48000, owner: 'Vocal', onCommit: (change: Record<number, number>, label: string) => { commits.push({ change, label }) } })))
  const p = defaultParams('parametricEq')
  render(p)
  const nodes = q('[data-testid="fx-eq-node"]')
  assert.equal(nodes.length, 6)
  assert.equal(q('[data-testid="fx-eq-pass"]').length, 2)
  const flat = q('[data-testid="fx-eq-line"]')[0].getAttribute('d')
  assert.match(flat ?? '', /^M0\.0,80\.0 /, 'flat curve on the 0 dB line')
  // band 3: two Up presses (held) = +1 dB, one commit
  key(nodes[2], 'keydown', 'ArrowUp'); key(nodes[2], 'keydown', 'ArrowUp')
  assert.equal(commits.length, 0)
  key(nodes[2], 'keyup', 'ArrowUp')
  assert.deepEqual(commits, [{ change: { 10: 1 }, label: 'Change Band 3' }])
  // Right = up a semitone of frequency (1/12 octave); PageUp = Q x1.12
  key(nodes[2], 'keydown', 'ArrowRight'); key(nodes[2], 'keydown', 'PageUp'); key(nodes[2], 'keyup', 'PageUp')
  assert.equal(commits.length, 2)
  const c1 = commits[1].change as Record<number, number>
  assert.ok(Math.abs(c1[9] - 1000 * 2 ** (1 / 12)) < 0.01 && Math.abs(c1[11] - 1.12) < 1e-9)
  // high-pass handle
  const hp = q('[data-testid="fx-eq-pass"][data-pass="hp"]')[0]
  key(hp, 'keydown', 'ArrowRight'); key(hp, 'keyup', 'ArrowRight')
  assert.deepEqual(Object.keys(commits[2].change), ['25'])
  // the curve follows new parameters (band 3 +6 dB bell)
  render(p.map((v, i) => (i === 10 ? 6 : v)))
  assert.notEqual(q('[data-testid="fx-eq-line"]')[0].getAttribute('d'), flat)
  assert.match(q('[data-testid="fx-eq-node"]')[2].getAttribute('aria-valuetext') ?? '', /1 kHz, 6\.0 dB, Q 1/)
})

test('insertLaneCommand: lane created with the current value on the 0..1 scale, once', () => {
  let s = emptyMusicSection()
  const run = (cmd: Parameters<typeof applyMusicCommand>[1]): void => {
    const r = applyMusicCommand(s, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  run({ op: 'addTrack', id: 't1', name: 'Vox' })
  const ins = newInsert('fx1', 'parametricEq')
  run({ op: 'setInserts', target: 't1', inserts: [ins] })
  const cmd = model.insertLaneCommand(s, 't1', ins, 'b3freq', 'auto-1', 0)
  assert.ok(cmd && cmd.op === 'automationAddPoint')
  if (cmd && cmd.op === 'automationAddPoint') {
    assert.deepEqual(cmd.create?.param, { slot: 'fx1', key: 'b3freq' })
    assert.ok(Math.abs(cmd.v - model.knobOf(INSERT_PARAMS.parametricEq[9], 1000)) < 1e-9)
  }
  run(cmd!)
  assert.equal(model.insertLaneCommand(s, 't1', ins, 'b3freq', 'auto-2', 0), null, 'one lane per parameter')
  assert.ok(model.insertLaneCommand(s, 't1', ins, 'b3gain', 'auto-3', 0), 'another key of the same insert gets its own lane')
  assert.ok(model.insertLaneCommand(s, 't1', ins, null, 'auto-4', 0)?.op === 'automationAddPoint')
  assert.equal(model.insertLaneCommand(s, 't1', newInsert('fx2', 'delay'), 'sync', 'auto-5', 0), null, 'not automatable')
  assert.equal(model.laneTarget('@master'), 'master')
})
