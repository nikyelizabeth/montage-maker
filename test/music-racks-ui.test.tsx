// MX-racksd cp3: the Rack panel of an instrument track in jsdom. Every edit is one `setRack` command ("Change rack", one undo step,
// same result as the direct command); a track without plugin slots cannot start a rack; passed-through layers are announced.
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
const { RackPanel } = await import('../src/renderer/src/components/music/RackPanel')
const { applyMusicCommand, commandLabel, emptyMusicSection } = await import('../src/shared/music/model')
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
  const t = music().tracks.find((x) => x.id === id)!
  return h(RackPanel, { track: t })
}

const slot = (id: string, name: string) => ({ v: 1, id, plugin: { name }, bypass: false, mix: 1 })
function seed(slots: number): Section {
  let s = emptyMusicSection()
  const r = applyMusicCommand(s, { op: 'addMidiTrack', id: 'm1', name: 'Lead' } as never)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (r.ok) s = r.section
  s = { ...s, tracks: s.tracks.map((t) => (t.id === 'm1' && slots ? ({ ...t, pluginSlots: Array.from({ length: slots }, (_, i) => slot(`p${i + 1}`, `Plugin ${i + 1}`)) } as typeof t) : t)) }
  return s
}
function load(s: Section): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host, { id: 'm1' })))
}
const rackOf = () => (music().tracks[0] as unknown as { rack?: { layers: { id: string; deviceRef: string; bypass?: boolean }[]; voicePolicy?: string; macros?: { id: string }[] } }).rack

test('a track without plugin slots cannot start a rack and says why', () => {
  load(seed(0))
  assert.equal(q('[data-testid="rack-add"]').length, 1)
  assert.equal((q('[data-testid="rack-add"]')[0] as HTMLButtonElement).disabled, true)
  assert.match(q('[data-testid="rack-panel"]')[0]!.textContent ?? '', /Add a plugin to this track first/)
})

test('Add rack = one setRack step with a layer per plugin slot; undo takes it back; Remove rack removes it', () => {
  const start = seed(2)
  load(start)
  const before = undoLabels().length
  click('[data-testid="rack-add"]')
  const expected = applyMusicCommand(start, { op: 'setRack', id: 'm1', rack: { layers: [{ id: 'ly1', deviceRef: 'p1' }, { id: 'ly2', deviceRef: 'p2' }] } } as never)
  assert.ok(expected.ok)
  assert.deepEqual(rackOf(), expected.ok ? (expected.section.tracks[0] as unknown as { rack: unknown }).rack : null, 'same result as the direct command')
  assert.equal(undoLabels().length, before + 1, 'one undo step')
  assert.equal(undoLabels().at(-1), commandLabel({ op: 'setRack', id: 'm1', rack: null }))
  assert.equal(undoLabels().at(-1), 'Change rack')
  assert.equal(q('[data-testid="rack-layer-ly1"]').length, 1)
  assert.equal(q('[data-testid="rack-layer-ly2"]').length, 1)
  act(() => store.undo())
  assert.equal(rackOf(), undefined, 'one undo removes the rack again')
  act(() => store.redo())
  click('[data-testid="rack-remove"]')
  assert.equal(rackOf(), undefined)
  assert.equal(q('[data-testid="rack-add"]').length, 1, 'back to the empty state')
})

test('bypass, add layer, voice policy and macros are each one "Change rack" step; a bypassed layer is announced as passing through', () => {
  load(seed(2))
  click('[data-testid="rack-add"]')
  let n = undoLabels().length
  click('[data-testid="rack-layer-bypass-ly1"]')
  assert.equal(rackOf()!.layers[0]!.bypass, true)
  assert.equal(undoLabels().length, n + 1)
  assert.match(q('[data-testid="rack-panel"]')[0]!.textContent ?? '', /Bypassed: audio passes through this layer/)

  n = undoLabels().length
  click('[data-testid="rack-layer-add"]')
  assert.equal(rackOf()!.layers.length, 3)
  assert.equal(rackOf()!.layers[2]!.id, 'ly3')
  assert.equal(undoLabels().length, n + 1)

  const policy = q('[data-testid="rack-policy"]')[0] as unknown as HTMLSelectElement
  n = undoLabels().length
  act(() => { policy.value = 'dropNewest'; policy.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
  assert.equal(rackOf()!.voicePolicy, 'dropNewest')
  assert.equal(undoLabels().length, n + 1)

  n = undoLabels().length
  click('[data-testid="rack-macro-add"]')
  assert.deepEqual(rackOf()!.macros!.map((m) => m.id), ['m1'])
  const target = q('[data-testid="rack-macro-target-m1"]')[0] as unknown as HTMLSelectElement
  // M2: options show plugin names (not raw layer ids); ly3 reuses Plugin 1 after Add layer
  const targetLabels = [...target.options].map((o) => o.textContent)
  assert.deepEqual(targetLabels, ['Nothing yet', 'Plugin 1', 'Plugin 2', 'Plugin 1'])
  assert.ok(!targetLabels.includes('ly1') && !targetLabels.includes('ly2'))
  act(() => { target.value = 'ly2'; target.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
  const macro = rackOf()!.macros![0] as unknown as { targets: { prop: string; layer: string; from: number; to: number }[] }
  assert.deepEqual(macro.targets, [{ prop: 'layerGainDb', layer: 'ly2', from: -12, to: 0 }])
  assert.equal(undoLabels().length, n + 2)
  assert.ok(undoLabels().slice(-2).every((l) => l === 'Change rack'))
})

test('FIX review M1+M2: Advanced zone/fade/gain collapsed; macro targets use plugin names', () => {
  load(seed(2))
  click('[data-testid="rack-add"]')
  assert.equal(q('[data-testid="rack-layer-bypass-ly1"]').length, 1, 'bypass stays primary')
  assert.equal(q('[data-testid="rack-macro-add"]').length, 1, 'macros stay reachable')
  assert.equal(q('[data-testid="rack-policy"]').length, 1, 'voice policy stays reachable')
  assert.equal(q('[data-testid="rack-layer-advanced-ly1"]').length, 0, 'Advanced body collapsed by default')
  assert.equal(q('[data-testid="rack-layer-advanced-ly2"]').length, 0)
  const toggles = q('[data-testid="rack-layer-ly1"] .ui-section-toggle').filter((el) => (el.textContent ?? '').includes('Advanced'))
  assert.equal(toggles.length, 1)
  assert.equal(toggles[0]!.getAttribute('aria-expanded'), 'false')
  act(() => { toggles[0]!.click() })
  assert.equal(q('[data-testid="rack-layer-advanced-ly1"]').length, 1)
  assert.match(q('[data-testid="rack-layer-advanced-ly1"]')[0]!.textContent ?? '', /Layer gain/)
  assert.match(q('[data-testid="rack-layer-advanced-ly1"]')[0]!.textContent ?? '', /Lowest key/)
  click('[data-testid="rack-macro-add"]')
  const target = q('[data-testid="rack-macro-target-m1"]')[0] as unknown as HTMLSelectElement
  assert.deepEqual([...target.options].map((o) => o.textContent), ['Nothing yet', 'Plugin 1', 'Plugin 2'])
})
