// MX-expression-maps-ui: the expression map panel in jsdom. Every edit is one `setExpressionMap` command ("Change expression map", one undo step).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { ExpressionMapPanel } = await import('../src/renderer/src/components/music/ExpressionMapPanel')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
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
const click = (sel: string): void => act(() => { q(sel)[0]!.click() })

function Host({ id }: { id: string }): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  return h(ExpressionMapPanel, { track: music().tracks.find((x) => x.id === id)! })
}
function load(): void {
  let s = emptyMusicSection()
  const r = applyMusicCommand(s, { op: 'addMidiTrack', id: 'm1', name: 'Strings' } as never)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (r.ok) s = r.section
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host, { id: 'm1' })))
}
type Art = { id: string; name: string; cc: unknown[]; outputNotes?: number[] }
const arts = () => ((music().tracks[0] as unknown as { expressionMap?: { active?: string; articulations: Art[] } }).expressionMap)
const typeInput = (sel: string, value: string): void => {
  act(() => {
    const el = q(sel)[0] as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
    setter.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  // React's onBlur listens for focusout (see clip-launcher-ui / expressionsSectionDom).
  act(() => {
    q(sel)[0]!.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }))
  })
}

test('add articulation is one undo step, first becomes active, cc add, remove, undo restores', () => {
  load()
  assert.equal(arts(), undefined)
  const before = undoLabels().length
  click('[data-testid="exprmap-add"]')
  assert.equal(arts()!.articulations.length, 1)
  assert.equal(arts()!.active, 'art1')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Change expression map')
  click('[data-testid="exprmap-addcc-art1"]')
  assert.equal(arts()!.articulations[0]!.cc.length, 1)
  click('[data-testid="exprmap-add"]')
  assert.equal(arts()!.articulations.length, 2)
  act(() => { store.undo() })
  assert.equal(arts()!.articulations.length, 1)
  click('[data-testid="exprmap-delete-art1"]')
  assert.equal(arts()!.articulations.length, 0)
  assert.equal(arts()!.active, undefined)
  click('[data-testid="exprmap-remove"]')
  assert.equal(arts(), undefined)
})

test('rename articulation is one undo step and Active select shows the new name', () => {
  load()
  click('[data-testid="exprmap-add"]')
  const before = undoLabels().length
  typeInput('[data-testid="exprmap-name-art1"]', 'Sustain')
  assert.equal(arts()!.articulations[0]!.name, 'Sustain')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Change expression map')
  const active = doc.querySelector('[data-testid="exprmap-active"]') as HTMLSelectElement
  assert.ok([...active.options].some((o) => o.textContent === 'Sustain'))
})

test('layered output notes add, remove, and stay in the same undo family', () => {
  load()
  click('[data-testid="exprmap-add"]')
  const before = undoLabels().length
  click('[data-testid="exprmap-addout-art1"]')
  assert.deepEqual(arts()!.articulations[0]!.outputNotes, [12])
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Change expression map')
  click('[data-testid="exprmap-addout-art1"]')
  assert.deepEqual(arts()!.articulations[0]!.outputNotes, [12, 12])
  click('[data-testid="exprmap-delout-art1-0"]')
  assert.deepEqual(arts()!.articulations[0]!.outputNotes, [12])
  click('[data-testid="exprmap-delout-art1-0"]')
  assert.equal(arts()!.articulations[0]!.outputNotes, undefined)
})
