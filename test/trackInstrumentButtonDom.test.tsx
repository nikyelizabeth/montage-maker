// FIX-instrument-discoverability-shots: the Arrange header Instrument button in jsdom. Clicking it opens the picker dialog; choosing a
// preset runs the same `setInstrument` command the Piano Roll picker uses (identical resulting section and undo label) as ONE undo step.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
// the sampler editor's Library browser reads the library snapshot; null = "no answer", which the store treats as an empty Library
const library = new Proxy({}, { get: (_t, k) => (k === 'snapshot' ? () => Promise.resolve(null) : k === 'then' ? undefined : stub) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'library' ? library : k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { TrackInstrumentButton } = await import('../src/renderer/src/components/music/TrackInstrumentButton')
const { applyMusicCommand, commandLabel, emptyMusicSection } = await import('../src/shared/music/model')
const { INSTRUMENT_PRESETS } = await import('../src/shared/music/instrumentPresets')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection

const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const undoLabels = (): string[] => store.getHistory().undo.map((x) => x.label)
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const q = (sel: string) => [...doc.querySelectorAll(sel)] as HTMLElement[]

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  const s = music()
  return h('div', null, ...s.tracks.map(t => h(TrackInstrumentButton, { key: t.id, track: t, section: s, testId: `ti-${t.id}` })))
}

function seed(): Section {
  let s = emptyMusicSection()
  for (const c of [{ op: 'addMidiTrack', id: 'm1', name: 'Lead' }, { op: 'addDrumTrack', id: 'd1', name: 'Drums' }]) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  return s
}

test('header button opens the picker; choosing a preset is the same setInstrument command, one undo step', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const start = seed()
  act(() => store.load({ ...p, music: start } as never, null))
  act(() => root.render(h(Host)))
  assert.equal(q('[data-testid="track-instrument-dialog"]').length, 0, 'closed until clicked')
  act(() => { q('[data-testid="ti-m1"]')[0]!.click() })
  assert.equal(q('[data-testid="track-instrument-dialog"]').length, 1, 'dialog open')
  const select = q('[data-testid="instrument-select"]')[0] as unknown as HTMLSelectElement
  assert.ok(select, 'picker select rendered inside the dialog')
  const preset = INSTRUMENT_PRESETS[0]!
  const before = undoLabels().length
  act(() => {
    select.value = preset.id
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  const cmd = { op: 'setInstrument' as const, id: 'm1', instrument: { preset: preset.id } }
  const expected = applyMusicCommand(start, cmd)
  assert.ok(expected.ok)
  assert.deepEqual(music().tracks[0]!.instrument, expected.ok ? expected.section.tracks[0]!.instrument : null, 'same result as the direct command')
  assert.equal(undoLabels().length, before + 1, 'one undo step')
  assert.equal(undoLabels().at(-1), commandLabel(cmd))
  act(() => store.undo())
  assert.equal(music().tracks[0]!.instrument?.preset, undefined, 'one undo takes the choice back')
})

test('the drum header button opens the Drum Rack tab instead of the picker dialog', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: seed() } as never, null))
  act(() => root.render(h(Host)))
  const seen: unknown[] = []
  const on = (e: Event): void => { seen.push((e as CustomEvent).detail) }
  dom.window.addEventListener('mm-open-lower', on)
  act(() => { q('[data-testid="ti-d1"]')[0]!.click() })
  dom.window.removeEventListener('mm-open-lower', on)
  assert.equal(q('[data-testid="track-instrument-dialog"]').length, 0, 'no dialog for a drum track')
  assert.deepEqual(seen, ['drums'])
})
