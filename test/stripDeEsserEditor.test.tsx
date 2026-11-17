// Channel strip finish: the de-esser in the built-in effect editor (components/music/fx/InsertEditor.tsx) in jsdom. Mode is a
// segmented control, Listen a switch, each pick is exactly one change (= one setInserts command = one undo step), and the
// readout under the controls says what the settings do.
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
const { FxVisual, deEssReadout } = await import('../src/renderer/src/components/music/fx/FxVisual')
const { changeInsert, newInsert } = await import('../src/shared/audioInserts')
const { applyMusicCommand } = await import('../src/shared/music/model')
const { starterMusicSection } = await import('../src/shared/music/starter')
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

function mount(ins: Ins): { changes: { change: Change; label: string }[] } {
  const hns = { changes: [] as { change: Change; label: string }[] }
  act(() => root.render(h(InsertEditor, {
    ins, owner: 'Vocal', presets: null as never,
    onChange: (change: Change, label: string) => { hns.changes.push({ change, label }) },
    onShowLane: () => null,
    hasLane: () => false
  }, h(FxVisual, { ins }))))
  return hns
}

test('de-esser editor: six controls, Mode segmented, Listen a switch, each pick one valid change', () => {
  const ins = newInsert('d1', 'deEsser')
  let hns = mount(ins)
  assert.deepEqual(q('[data-testid="fx-param"]').map((p) => p.getAttribute('data-key')), ['freq', 'threshold', 'range', 'release', 'mode', 'listen'])
  const seg = q('[data-testid="fx-param"][data-key="mode"] [role="tab"]')
  assert.deepEqual(seg.map((b) => b.textContent), ['Split', 'Wideband'])
  act(() => seg[1]!.click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 4: 1 } }])
  assert.ok(changeInsert([ins], 'd1', hns.changes[0]!.change).ok)

  hns = mount(ins)
  const sw = q('[data-testid="fx-param"][data-key="listen"] [role="switch"]')
  assert.equal(sw.length, 1)
  act(() => sw[0]!.click())
  assert.deepEqual(hns.changes.map((c) => c.change), [{ params: { 5: 1 } }])
})

test('de-esser readout follows the settings, in the knobs\' own number format', () => {
  const ins = newInsert('d1', 'deEsser')
  mount(ins)
  assert.equal(q('[data-testid="fx-deess"]')[0]?.textContent, 'Cuts the highs above 6 kHz by up to 6.0 dB when they pass -30.0 dB')
  const freqKnob = q('[data-testid="fx-param"][data-key="freq"]')[0]!
  assert.ok(freqKnob.textContent!.includes('6 kHz'), 'knob and readout show the same frequency text')
  assert.equal(deEssReadout({ ...ins, params: [8500, -36, 8, 50, 1, 0] }), 'Turns the whole signal down by up to 8.0 dB when the highs above 8.5 kHz pass -36.0 dB')
  assert.equal(deEssReadout({ ...ins, params: [7000, -30, 6, 60, 0, 1] }), 'Listening to the detector: only the sound above 7 kHz plays')
})

test('de-esser shows the live gain-reduction meter like the compressor: value when one arrives, empty state otherwise', () => {
  const ins = newInsert('d1', 'deEsser')
  act(() => root.render(h(FxVisual, { ins, grDb: -4.7 })))
  const gr = q('[data-testid="fx-gr"]')
  assert.equal(gr.length, 1)
  assert.equal(gr[0]!.getAttribute('data-live'), 'true')
  assert.equal(gr[0]!.querySelector('meter')?.getAttribute('aria-label'), 'Gain reduction 4.7 dB')
  assert.equal(gr[0]!.querySelector('.fx-gr-value')?.textContent, '-4.7 dB')
  act(() => root.render(h(FxVisual, { ins })))
  assert.equal(q('[data-testid="fx-gr"]')[0]!.getAttribute('data-live'), null)
  assert.equal(q('[data-testid="fx-deess"]').length, 1, 'the readout stays beside the meter')
})

test('Listen has a "Detector" caption and says what it does in its tooltip', () => {
  mount(newInsert('d1', 'deEsser'))
  const p = q('[data-testid="fx-param"][data-key="listen"]')[0]!
  assert.equal(p.getAttribute('data-caption'), '')
  assert.equal(p.querySelector('.ui-segmented-label')?.textContent, 'Detector')
  assert.equal(p.querySelector('[title]')?.getAttribute('title'), 'Hear only what the de-esser detects')
})
test('Space on Listen / a Mode segment stays with the control; on a knob it still reaches the window (play/stop)', () => {
  mount(newInsert('d1', 'deEsser'))
  const seen: string[] = []
  const onWin = (e: Event): void => { seen.push(((e.target as HTMLElement).getAttribute('role') ?? '')) }
  dom.window.addEventListener('keydown', onWin)
  try {
    const space = (el: Element): void => { act(() => { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })) }) }
    space(q('[data-key="listen"] [role="switch"]')[0]!)
    space(q('[data-key="mode"] [role="tab"]')[0]!)
    assert.deepEqual(seen, [], 'the switch and the segment keep Space')
    space(q('[data-key="freq"] [role="slider"]')[0]!)
    assert.deepEqual(seen, ['slider'])
  } finally { dom.window.removeEventListener('keydown', onWin) }
})

test('an edit from the editor is one setInserts command: undo gives the exact previous chain', () => {
  const s = starterMusicSection()
  const id = s.tracks[0]!.id
  const add = applyMusicCommand(s, { op: 'setInserts', target: id, inserts: [newInsert('d1', 'deEsser')], label: 'Add De-esser' })
  assert.ok(add.ok)
  if (!add.ok) return
  const chain = add.section.tracks.find((t) => t.id === id)!.inserts!
  const edit = changeInsert(chain, 'd1', { params: { 1: -40 } })
  assert.ok(edit.ok)
  if (!edit.ok) return
  const after1 = applyMusicCommand(add.section, { op: 'setInserts', target: id, inserts: edit.chain, label: 'Change De-esser' })
  assert.ok(after1.ok)
  if (!after1.ok) return
  assert.equal(after1.section.tracks.find((t) => t.id === id)!.inserts![0]!.params[1], -40)
  assert.equal(JSON.stringify(add.section.tracks.find((t) => t.id === id)!.inserts), JSON.stringify(chain), 'the previous section (undo) keeps -30 dB')
})
