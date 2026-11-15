// Modulation dialog: an audio follower is added from the Type picker (it starts listening to the first track), offers only
// track volume / pan targets, and an assignment to a later track plays (the engine path gets it, no notice).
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
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { ModulationDialog } = await import('../src/renderer/src/components/music/modulationPanel')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { applyModulation, modulationReport, readModulators, sectionFollowers } = await import('../src/shared/music/modulation')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection

function section(): Section {
  let s = emptyMusicSection()
  for (const c of [{ op: 'addTrack', id: 'kick', name: 'Kick' }, { op: 'addTrack', id: 'pad', name: 'Pad' }]) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  return s
}
const music = (): Section => (store.getState().project as unknown as { music: Section }).music

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const one = (sel: string): HTMLElement => { const e = doc.querySelector(sel); assert.ok(e, `missing ${sel}`); return e as HTMLElement }
const pick = (sel: string, value: string): void => {
  const el = one(sel) as HTMLSelectElement
  act(() => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
}

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  return h(ModulationDialog, { section: music(), onClose: () => undefined })
}

test('Modulation dialog: add an audio follower, it listens to Kick and ducks the Pad volume', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => store.load({ ...p, music: section() } as never, null))
  act(() => root.render(h(Host)))
  pick('[data-testid="mod-kind"]', 'follower')
  act(() => one('[data-testid="mod-add"]').click())
  const [m] = readModulators(music())
  assert.equal(m?.kind, 'follower')
  assert.equal(m.source?.track, 'kick', 'a new follower listens to the first track')
  assert.equal((one('[data-testid="mod-follow-source"]') as HTMLSelectElement).value, 'kick')
  // what the engine follows is offered: track volume / pan and the master volume (no effects in this project)
  const labels = [...(one('[data-testid="mod-assign"]') as HTMLSelectElement).options].map((o) => o.textContent ?? '').slice(1)
  assert.deepEqual(labels, ['Kick · Volume', 'Kick · Pan', 'Pad · Volume', 'Pad · Pan', 'Master · Volume'])
  const padVol = [...(one('[data-testid="mod-assign"]') as HTMLSelectElement).options].find((o) => o.textContent === 'Pad · Volume')!.value
  pick('[data-testid="mod-assign"]', padVol)
  const s = music()
  assert.equal(readModulators(s)[0].targets[0]?.track, 'pad')
  assert.deepEqual(modulationReport(s).assignments, {}, 'it plays: no notice')
  assert.deepEqual(sectionFollowers(applyModulation(s)).map((f) => [f.source, f.target, f.prop]), [['kick', 'pad', 'volume']])
  assert.equal(doc.querySelectorAll('.mod-why').length, 0)
})
