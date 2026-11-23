// MX-midi-fx-ui: the MIDI FX panel in jsdom. Every edit is one `setMidiFx` command ("Change MIDI FX", one undo step); bypass keeps the device.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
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
const { MidiFxPanel } = await import('../src/renderer/src/components/music/MidiFxPanel')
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
  return h(MidiFxPanel, { track: music().tracks.find((x) => x.id === id)! })
}
function load(): void {
  let s = emptyMusicSection()
  const r = applyMusicCommand(s, { op: 'addMidiTrack', id: 'm1', name: 'Lead' } as never)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (r.ok) s = r.section
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host, { id: 'm1' })))
}
const devices = () => ((music().tracks[0] as unknown as { midiFx?: { devices: { id: string; kind: string; bypass?: boolean }[] } }).midiFx?.devices ?? [])

test('add is one undo step, bypass keeps the device, undo restores', () => {
  load()
  assert.equal(devices().length, 0)
  const before = undoLabels().length
  click('[data-testid="midifx-add"]')
  assert.equal(devices().length, 1)
  assert.equal(devices()[0]!.kind, 'noteEcho')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Change MIDI FX')
  click('[data-testid="midifx-bypass-noteEcho1"]')
  assert.equal(devices().length, 1)
  assert.equal(devices()[0]!.bypass, true)
  click('[data-testid="midifx-add"]')
  assert.equal(devices().length, 2)
  click('[data-testid="midifx-up-noteEcho2"]')
  assert.deepEqual(devices().map((d) => d.id), ['noteEcho2', 'noteEcho1'])
  act(() => { store.undo() })
  assert.deepEqual(devices().map((d) => d.id), ['noteEcho1', 'noteEcho2'])
  click('[data-testid="midifx-delete-noteEcho2"]')
  assert.deepEqual(devices().map((d) => d.id), ['noteEcho1'])
  click('[data-testid="midifx-remove"]')
  assert.equal(devices().length, 0)
})
