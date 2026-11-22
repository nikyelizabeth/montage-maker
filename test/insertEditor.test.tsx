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
const { mbParamUnused, mbParamRows } = await import('../src/renderer/src/components/music/fx/multibandModel')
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
    // hidden parameters (an unfinished feature's slot, e.g. the convolution reverb's IR source) get no control
    // multiband: the crossovers and bands above the chosen band count get no control either
    // hardware insert: send / return are channel pickers and the round trip a readout with Ping (hardwareInsertEditor.test.tsx)
    const HW_OWN = type === 'hardware' ? ['send', 'ret', 'latency'] : []
    const shown = INSERT_PARAMS[type].filter((s) => !s.hidden && !mbParamUnused(ins, s.key) && !HW_OWN.includes(s.key))
    assert.equal(params.length, shown.length, `${type}: one control per parameter`)
    assert.equal(q('[data-testid="fx-mix"]').length, 1, `${type}: dry/wet`)
    // convolution: IR source is drawn first, on the import row; the rest keep table order
    // multiband: grouped rows (general, crossovers, one per band) with short labels inside each named row
    const mbRows = type === 'multiband' ? mbParamRows(ins) : null
    const mbOrder = mbRows ? [...mbRows.general.map((k) => ({ k, label: INSERT_PARAMS.multiband[k].label })), ...mbRows.crossovers, ...mbRows.bands.flatMap((b) => b.controls)] : null
    const order = type === 'convReverb' ? [...shown.filter((s) => s.key === 'source'), ...shown.filter((s) => s.key !== 'source')]
      : mbOrder ? mbOrder.map((r) => INSERT_PARAMS.multiband[r.k]) : shown
    const labels = mbOrder ? mbOrder.map((r) => r.label) : order.map((s) => s.label)
    params.forEach((p, k) => assert.match(p.textContent ?? '', new RegExp(labels[k].replace(/[()/]/g, '.')), `${type}: label ${k}`))
    const k = INSERT_PARAMS[type].indexOf(shown.find((s) => !s.steps)!)
    const dial = q('[role="slider"]', params[order.indexOf(INSERT_PARAMS[type][k])])[0]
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

test('every Oversampling pill names its latency cost in a tooltip (saturation, compressor, limiter)', () => {
  for (const t of ['saturation', 'compressor', 'limiter'] as const) {
    mount(newInsert('i1', t))
    const pills = q('[data-testid="fx-param"][data-key="oversample"] [role="tab"]')
    assert.equal(pills.length, 4, `${t}: four pills`)
    for (const p of pills) assert.match(p.getAttribute('title') ?? '', /latency/, `${t} ${p.textContent}: tooltip names latency`)
    const order = q('.fx-params > .fx-param').map((e) => e.getAttribute('data-key'))
    assert.deepEqual(order.slice(-2), ['mix', 'oversample'], `${t}: Dry/wet stays with the knobs, Oversampling ends the grid`)
    const titles = pills.map((p) => p.getAttribute('title'))
    assert.equal(titles[0], 'No oversampling: no added latency')
    if (t === 'limiter') assert.equal(titles[3], 'Less aliasing; adds latency and about 8x the CPU', 'limiter: no number (rate / Peak mode dependent)')
    else assert.equal(titles[1], 'Less aliasing; adds 43 samples of latency and about 2x the CPU')
  }
})

test('modes are segmented controls, on/off choices are switches; each pick is one change', () => {
  const sat = newInsert('i1', 'saturation')
  let hns = mount(sat)
  const seg = q('[data-testid="fx-param"][data-key="mode"] [role="tab"]')
  assert.deepEqual(seg.map((b) => b.textContent), ['Soft clip', 'Tape', 'Tube', 'Hard clip'])
  act(() => seg[2].click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 0: 2 } }])
  assert.deepEqual(q('[data-testid="fx-param"][data-key="oversample"] [role="tab"]').map((b) => b.textContent), ['1x', '2x', '4x', '8x'])
  assert.equal(q('[data-testid="fx-param"][data-key="autoGain"] [role="switch"]').length, 1)

  const ut = newInsert('i1', 'utility')
  hns = mount(ut)
  for (const k of ['invertL', 'invertR', 'mono', 'swap', 'dcFilter']) assert.equal(q(`[data-testid="fx-param"][data-key="${k}"] [role="switch"]`).length, 1, `${k} switch`)
  act(() => q('[data-testid="fx-param"][data-key="mono"] [role="switch"]')[0].click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 5: 1 } }])
  assert.ok(changeInsert([ut], 'i1', hns.changes[0].change).ok)

  hns = mount(newInsert('i1', 'limiter'))
  const lm = q('[data-testid="fx-param"][data-key="mode"] [role="tab"]')
  // short one-line pills, the full name in the tooltip (FIX-...-review L1)
  assert.deepEqual(lm.map((b) => b.textContent), ['Sample', 'True peak'])
  assert.equal(lm[0].getAttribute('title'), 'Sample peak')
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
  assert.equal(q('[data-testid="fx-decay-label"]')[0].textContent, 'RT60 2.00 s', 'label matches the Decay time knob (pre-delay not added)')

  const cv = newInsert('i1', 'convReverb') // studio room, whole IR
  show(cv)
  assert.equal(q('[data-testid="fx-conv-label"]')[0].textContent, 'Studio room · 1.1 s')
  assert.equal(q('[data-testid="fx-conv-decay"]')[0].getAttribute('data-ir-kind'), 'builtin')
  cv.params = fullParams('convReverb', cv.params).map((v, i) => (INSERT_PARAMS.convReverb[i].key === 'ir' ? 2 : INSERT_PARAMS.convReverb[i].key === 'trim' ? 50 : INSERT_PARAMS.convReverb[i].key === 'predelay' ? 15 : v))
  show(cv)
  assert.match(q('[data-testid="fx-conv-decay"]')[0].getAttribute('aria-label') ?? '', /^Concert hall: 15 ms pre-delay, 60 dB down after 2.60 s, impulse response 1.56 s long$/)

  // Own file + usable source: label and drawing describe the file, not the built-in space
  const own = newInsert('i1', 'convReverb')
  own.params = fullParams('convReverb', own.params).map((v, i) => (INSERT_PARAMS.convReverb[i].key === 'source' ? 1 : v))
  own.ir = { source: 'ir1' }
  const hall = { id: 'ir1', ref: 'm:hall', name: 'Hall IR stereo.wav', duration: 1.5, channels: 2, sampleRate: 48000 }
  show(own, { sources: [hall] })
  assert.equal(q('[data-testid="fx-conv-label"]')[0].textContent, 'Hall IR stereo.wav · 1.50 s', 'same precision as the file readout')
  assert.equal(q('[data-testid="fx-conv-decay"]')[0].getAttribute('data-ir-kind'), 'user')
  assert.match(q('[data-testid="fx-conv-decay"]')[0].getAttribute('aria-label') ?? '', /^Hall IR stereo\.wav: 0 ms pre-delay, impulse response 1\.50 s long$/)

  // Own file but missing source: fallback keeps the built-in space drawing
  show({ ...own, ir: { source: 'missing' } }, { sources: [hall] })
  assert.equal(q('[data-testid="fx-conv-label"]')[0].textContent, 'Studio room · 1.1 s')
  assert.equal(q('[data-testid="fx-conv-decay"]')[0].getAttribute('data-ir-kind'), 'fallback')
})

test('convolution: Impulse response reads Fallback space while IR source is Own file', () => {
  const tip = 'Plays when your own file cannot be used'
  const builtin = newInsert('i1', 'convReverb')
  mount(builtin)
  const irBuilt = q('[data-testid="fx-param"][data-key="ir"]')[0]
  assert.equal(irBuilt.querySelector('.ui-label')?.textContent, 'Impulse response')
  assert.equal(irBuilt.getAttribute('title'), null)
  assert.equal((irBuilt.querySelector('select') as HTMLSelectElement | null)?.disabled, false)

  const own = newInsert('i1', 'convReverb')
  own.params = fullParams('convReverb', own.params).map((v, i) => (INSERT_PARAMS.convReverb[i].key === 'source' ? 1 : v))
  mount(own)
  const irOwn = q('[data-testid="fx-param"][data-key="ir"]')[0]
  assert.equal(irOwn.querySelector('.ui-label')?.textContent, 'Fallback space')
  assert.equal(irOwn.getAttribute('title'), tip)
  const sel = irOwn.querySelector('select') as HTMLSelectElement
  assert.equal(sel.disabled, false, 'fallback space stays enabled')
  assert.equal(sel.getAttribute('title'), tip)
  assert.equal(sel.options.length, 6, 'built-in spaces still listed')
})

test('convolution: cut filters read "Off" at 0 Hz (display only), IR source sits before Import and the knobs, fallback select is wide', () => {
  const cv = newInsert('i1', 'convReverb')
  const at = (k: string) => INSERT_PARAMS.convReverb.findIndex((s) => s.key === k)
  const text = (k: string) => q(`[data-testid="fx-param"][data-key="${k}"] [role="slider"]`)[0].getAttribute('aria-valuetext')
  mount(cv)
  assert.equal(text('lowcut'), 'Off')
  assert.equal(text('highcut'), 'Off')
  cv.params = fullParams('convReverb', cv.params).map((v, i) => (i === at('lowcut') ? 200 : i === at('highcut') ? 8000 : v))
  const hns = mount(cv)
  assert.equal(text('lowcut'), '200 Hz')
  assert.equal(text('highcut'), '8 kHz')
  assert.equal(hns.changes.length, 0, 'display only: nothing written')
  assert.equal(fullParams('convReverb', cv.params)[at('lowcut')], 200)

  // IR source on the import row: DOM (= Tab) order is IR source -> Import -> first knob
  const panel = h('div', { className: 'fx-conv-ir', 'data-testid': 'conv-ir' }, h('button', { type: 'button', 'data-testid': 'conv-ir-import' }, 'Import impulse response…'))
  act(() => root.render(h(InsertEditor, { ins: newInsert('i1', 'convReverb'), owner: 'Vocal', presets: null, onChange: () => {}, onShowLane: () => null, hasLane: () => false }, h('svg', { 'data-testid': 'vis' }), panel)))
  const row = q('[data-testid="fx-conv-row"]')[0]
  assert.ok(row, 'import row')
  assert.equal(row.firstElementChild?.getAttribute('data-key'), 'source', 'IR source first on the row')
  assert.equal(q('[data-testid="fx-params"] [data-key="source"], .fx-params [data-key="source"]').length, 0, 'not in the knob grid')
  const focusables = q('button, [role="slider"], select, [role="tab"], [role="radio"], input').filter((e) => !e.closest('.fx-head'))
  const src = focusables.findIndex((e) => e.closest('[data-key="source"]'))
  const imp = focusables.findIndex((e) => e.getAttribute('data-testid') === 'conv-ir-import')
  const knob = focusables.findIndex((e) => e.closest('.fx-params'))
  assert.ok(src >= 0 && src < imp && imp < knob, `tab order source ${src} < import ${imp} < first knob ${knob}`)
  assert.ok(q('[data-testid="vis"]')[0].compareDocumentPosition(row) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'drawing above the row')
  assert.equal(q('.fx-params [data-key="ir"]')[0].hasAttribute('data-wide'), true, 'built-in space select spans two columns')
})

test('limiter Ceiling reads dBTP in True peak mode, dBFS in Sample peak; reverb cut filters read "Off" below their thresholds', () => {
  const text = (k: string) => q(`[data-testid="fx-param"][data-key="${k}"] [role="slider"]`)[0].getAttribute('aria-valuetext')
  const lim = newInsert('i1', 'limiter')
  mount(lim)
  assert.equal(text('ceiling'), '-1.0 dBFS')
  lim.params = fullParams('limiter', lim.params).map((v, i) => (INSERT_PARAMS.limiter[i].key === 'mode' ? 1 : v))
  let hns = mount(lim)
  assert.equal(text('ceiling'), '-1.0 dBTP')
  assert.equal(hns.changes.length, 0, 'display only')

  const rv = newInsert('i1', 'reverb')
  const at = (k: string) => INSERT_PARAMS.reverb.findIndex((s) => s.key === k)
  mount(rv)
  assert.equal(text('lowcut'), 'Off')
  assert.equal(text('highcut'), 'Off')
  rv.params = fullParams('reverb', rv.params).map((v, i) => (i === at('lowcut') ? 19 : i === at('highcut') ? 999 : v))
  mount(rv)
  assert.equal(text('lowcut'), 'Off', 'below 20 Hz the low cut is off')
  assert.equal(text('highcut'), 'Off', 'below 1000 Hz the high cut is off')
  rv.params = fullParams('reverb', rv.params).map((v, i) => (i === at('lowcut') ? 20 : i === at('highcut') ? 8000 : v))
  hns = mount(rv)
  assert.equal(text('lowcut'), '20 Hz')
  assert.equal(text('highcut'), '8 kHz')
  assert.equal(hns.changes.length, 0)
})

test('tempo sync: the Time / Rate knob is inactive (tooltip, still a Tab stop) and the readout follows Note value', () => {
  for (const [type, knob] of [['delay', 'time'], ['chorus', 'rate'], ['flanger', 'rate']] as const) {
    const ins = newInsert('i1', type)
    const vis = h('p', { className: 'fx-readout', 'data-testid': 'fx-sync' }, 'readout')
    const show = (i: Ins): void => { act(() => root.render(h(InsertEditor, { ins: i, owner: 'Vocal', presets: null, onChange: () => {}, onShowLane: () => null, hasLane: () => false }, vis))) }
    show(ins)
    const cell = (): HTMLElement => q(`[data-testid="fx-param"][data-key="${knob}"]`)[0]
    assert.equal(cell().hasAttribute('data-inactive'), false, `${type}: sync off -> ${knob} active`)
    assert.equal(q('[data-testid="fx-sync"]').length, 0, `${type}: no readout while sync is off`)
    const noteCell = (): HTMLElement => q('[data-testid="fx-param"][data-key="note"]')[0]
    assert.equal(noteCell().hasAttribute('data-inactive'), true, `${type}: sync off -> Note value inactive`)
    assert.equal(noteCell().getAttribute('title'), 'Used only while Tempo/Rate sync is on')
    ins.params = fullParams(type, ins.params).map((v, i) => (INSERT_PARAMS[type][i].key === 'sync' ? 1 : v))
    show(ins)
    assert.equal(cell().hasAttribute('data-inactive'), true, `${type}: sync on -> ${knob} inactive`)
    assert.match(cell().getAttribute('title') ?? '', /^Not used while (Tempo|Rate) sync is on/)
    assert.equal(noteCell().hasAttribute('data-inactive'), false, `${type}: sync on -> Note value active`)
    const dial = q('[role="slider"]', cell())[0]
    assert.equal(dial.getAttribute('tabindex'), '0', `${type}: still a Tab stop`)
    const params = q('.fx-params > *')
    const note = params.findIndex((e) => e.getAttribute('data-key') === 'note')
    assert.ok(params[note + 1]?.classList.contains('fx-sync-cell'), `${type}: readout right after Note value`)
    assert.equal(q('[data-testid="fx-sync"]', params[note + 1]).length, 1)
  }
})

test('utility: knobs + dry/wet on one row, the five switches on their own row in table order', () => {
  mount(newInsert('i1', 'utility'))
  const knobs = q('[data-testid="fx-knob-row"] > *').map((e) => e.getAttribute('data-key'))
  assert.deepEqual(knobs, ['gain', 'balance', 'width', 'mix'])
  const sw = q('[data-testid="fx-switch-row"] > .fx-param')
  assert.deepEqual(sw.map((e) => e.getAttribute('data-key')), ['invertL', 'invertR', 'mono', 'swap', 'dcFilter'])
  for (const e of sw) assert.equal(q('[role="switch"]', e).length, 1)
})

test('custom settings: one-line indicator with a "?" (no paragraph, no "open this editor")', () => {
  const comp = { ...newInsert('i1', 'convReverb'), mix: 0.4 }
  const render = (uxLevel: 'standard' | 'pro'): void => act(() => root.render(h(InsertEditor, { ins: comp, owner: 'Vocal', presets: null, uxLevel, onChange: () => {}, onShowLane: () => null, hasLane: () => false })))
  render('pro')
  assert.equal(q('[data-testid="fx-pro-modified"]').length, 0, 'Pro: no indicator')
  render('standard')
  const hint = q('[data-testid="fx-pro-modified"]')[0]
  assert.ok(hint, 'Standard + custom value: indicator shown (data stays visible)')
  assert.equal(q('p', hint).length, 0, 'no paragraph until "?" is opened')
  assert.equal(hint.querySelector('.fx-pro-modified-text')?.textContent, '● Custom settings')
  assert.doesNotMatch(hint.textContent ?? '', /open this editor/i)
  assert.equal(q('[data-testid="fx-pro-modified-help"]').length, 1, '"?" carries the Ctrl K hint')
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

test('keyboard-opened menus: the start item takes focus once the popover is visible; Escape closes only the menu', () => {
  // Record the popover's visibility at the moment a menu item gets focus (a hidden item cannot take focus in Chromium).
  const seen: string[] = []
  const onFocus = (e: Event): void => {
    const t = e.target as HTMLElement
    if (t.getAttribute?.('role')?.startsWith('menuitem')) seen.push((t.closest('.ui-popover') as HTMLElement | null)?.style.visibility ?? 'none')
  }
  doc.addEventListener('focusin', onFocus, true)
  try {
    mount(newInsert('i1', 'compressor'))
    const param = q('[data-testid="fx-param"][data-key="threshold"]')[0]
    const dial = q('[role="slider"]', param)[0]
    act(() => dial.focus())
    fire(dial, new dom.window.KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true }))
    assert.equal(doc.activeElement?.getAttribute('role'), 'menuitem', 'Shift+F10: focus in the menu')
    assert.deepEqual(seen, ['visible'], 'focused only after placement')
    key(doc.activeElement!, 'keydown', 'Escape')
    assert.equal(q('[role="menu"]', doc.body).length, 0, 'menu closed')
    assert.equal(doc.activeElement, dial, 'focus back on the knob')
    assert.equal(q('[data-testid="fx-param"]').length > 0, true, 'editor still open')

    seen.length = 0
    const presets = q('button[aria-haspopup="menu"]')[0]
    act(() => presets.focus())
    fire(presets, new dom.window.MouseEvent('click', { bubbles: true }))
    assert.equal(doc.activeElement?.getAttribute('role'), 'menuitem', 'Presets: focus in the menu')
    assert.deepEqual(seen, ['visible'])
    key(doc.activeElement!, 'keydown', 'Escape')
    assert.equal(doc.activeElement, presets, 'focus back on Presets')
  } finally {
    doc.removeEventListener('focusin', onFocus, true)
  }
})

test('presets: factory + user presets of this type; picking one is one change', async () => {
  const ins = newInsert('i1', 'saturation')
  const user = [{ id: 'u1', name: 'My crunch', type: 'saturation', mix: 0.8, params: [3, 12, 0, 0, 1, 2] }, { id: 'u2', name: 'Other type', type: 'delay', mix: 0.3, params: [100, 0.2, 5000, 0] }]
  const hns = mount(ins, { list: async () => ({ ok: true, user }), save: async () => ({ ok: false, reason: 'x' }), importFile: async () => ({ ok: false, reason: 'x', canceled: true }) })
  await flush()
  fire(q('button[aria-haspopup="menu"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  const labels = q('[role="menuitem"]', doc.body).map((i) => i.textContent)
  const factory = FACTORY_PRESETS.filter((p) => p.type === 'saturation').map((p) => p.name)
  assert.deepEqual(labels, [...factory, 'My crunch', 'Save as preset…', 'Import preset file…', 'Rename preset…', 'Export preset file…', 'Delete preset…'])
  fire(q('[role="menuitem"]', doc.body).find((i) => i.textContent === 'My crunch')!, new dom.window.MouseEvent('click', { bubbles: true }))
  assert.equal(hns.changes.length, 1)
  assert.equal(hns.changes[0].label, 'Preset My crunch')
  assert.ok(changeInsert([ins], 'i1', hns.changes[0].change).ok)
})

test('my presets: rename, export and delete (with confirmation) through the bridge; none offered without own presets', async () => {
  const calls: string[] = []
  let user = [
    { id: 'u1', name: 'My crunch', type: 'saturation', mix: 0.8, params: [3, 12, 0, 0, 1, 2] },
    { id: 'u2', name: 'Warm', type: 'saturation', mix: 0.5, params: [3, 6, 0, 0, 1, 2] },
    { id: 'u3', name: 'Echo', type: 'delay', mix: 0.3, params: [100, 0.2, 5000, 0] }
  ]
  const bridgeStub = {
    list: async () => ({ ok: true, user }),
    save: async () => ({ ok: false, reason: 'x' }),
    importFile: async () => ({ ok: false, reason: 'x', canceled: true }),
    rename: async (id: string, name: string) => { calls.push(`rename ${id} ${name}`); user = user.map((p) => (p.id === id ? { ...p, name } : p)); return { ok: true } },
    remove: async (id: string) => { calls.push(`delete ${id}`); user = user.filter((p) => p.id !== id); return { ok: true } },
    exportFile: async (id: string) => { calls.push(`export ${id}`); return { ok: true } }
  }
  mount(newInsert('i1', 'saturation'), bridgeStub)
  await flush()
  const open = (label: string): void => {
    fire(q('button[aria-haspopup="menu"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
    fire(q('[role="menuitem"]', doc.body).find((i) => i.textContent === label)!, new dom.window.MouseEvent('click', { bubbles: true }))
  }
  const form = (): HTMLFormElement => q('[data-testid="fx-manage"]')[0] as HTMLFormElement
  const submit = async (): Promise<void> => { fire(form(), new dom.window.Event('submit', { bubbles: true, cancelable: true })); await flush() }
  const setValue = (el: HTMLInputElement | HTMLSelectElement, v: string, ev: 'input' | 'change'): void => {
    act(() => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v)
      el.dispatchEvent(new dom.window.Event(ev, { bubbles: true }))
    })
  }

  // rename: choose "Warm" (only this type's presets are listed), type a new name
  open('Rename preset…')
  const sel = q('select', form())[0] as HTMLSelectElement
  assert.deepEqual([...sel.options].map((o) => o.textContent), ['My crunch', 'Warm'])
  setValue(sel, 'u2', 'change')
  setValue(q('input', form())[0] as HTMLInputElement, 'Warm tape', 'input')
  await submit()
  assert.deepEqual(calls, ['rename u2 Warm tape'])
  assert.equal(q('[data-testid="fx-manage"]').length, 0, 'form closes on success')
  assert.match(q('.fx-notice')[0].textContent ?? '', /Renamed “Warm” to “Warm tape”/)

  // export: the first own preset by default
  open('Export preset file…')
  await submit()
  assert.deepEqual(calls.at(-1), 'export u1')

  // delete: the form asks first; nothing is deleted until confirmed
  open('Delete preset…')
  assert.equal(form().dataset.kind, 'delete')
  assert.match(form().textContent ?? '', /Delete “My crunch” from this profile\? This cannot be undone\./)
  assert.equal(calls.length, 2, 'opening the confirmation deletes nothing')
  fire([...form().querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!, new dom.window.MouseEvent('click', { bubbles: true }))
  assert.equal(calls.length, 2, 'Cancel deletes nothing')
  open('Delete preset…')
  await submit()
  assert.deepEqual(calls.at(-1), 'delete u1')
  fire(q('button[aria-haspopup="menu"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  assert.ok(!q('[role="menuitem"]', doc.body).some((i) => i.textContent === 'My crunch'), 'deleted preset gone after reload')
  fire(doc.activeElement!, new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

  // no own presets of this type: no rename/export/delete rows
  mount(newInsert('i1', 'compressor'), bridgeStub)
  await flush()
  fire(q('button[aria-haspopup="menu"]')[0], new dom.window.MouseEvent('click', { bubbles: true }))
  const rows = q('[role="menuitem"]', doc.body).map((i) => i.textContent)
  assert.ok(!rows.includes('Rename preset…') && !rows.includes('Delete preset…') && !rows.includes('Export preset file…'))
  fire(doc.activeElement!, new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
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
