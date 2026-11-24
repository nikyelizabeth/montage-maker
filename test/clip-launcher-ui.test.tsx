// MX-clip-launcher: the session grid panel in jsdom. Every edit is one `setLauncher` command ("Change clip launcher", one undo step).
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
const { ClipLauncherPanel } = await import('../src/renderer/src/components/music/ClipLauncherPanel')
const { emptyMusicSection } = await import('../src/shared/music/model')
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
const pick = (sel: string, value: string): void => act(() => {
  const el = q(sel)[0] as HTMLSelectElement
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!
  setter.call(el, value)
  el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
})
const typeInput = (sel: string, value: string): void => {
  act(() => {
    const el = q(sel)[0] as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
    setter.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  // React's onBlur listens for focusout (see expressionsSectionDom.test.tsx).
  act(() => {
    q(sel)[0]!.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }))
  })
}

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  return h(ClipLauncherPanel, { section: music() })
}
function load(withClips: boolean): void {
  const clip = (id: string, length: number) => ({ id, media: { kind: 'music', id: 'src' }, sourceStart: 0, length, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0 })
  const tracks = withClips ? [{ id: 't1', type: 'audio', name: 'Drums', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1', 96000), clip('c2', 48000)] }] : []
  const s = { ...emptyMusicSection(), tracks } as unknown as Section
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host)))
}
const launcher = () => (music() as unknown as { launcher?: { scenes: { id: string; name: string }[]; slots: { trackId: string; sceneId: string; clipRef: string; follow?: { kind: string } }[]; quant?: unknown } }).launcher

test('no clips: honest empty state, nothing to launch', () => {
  load(false)
  assert.equal(q('[data-testid="empty-music-session"]').length, 1)
  assert.equal(q('[data-testid="launcher-add-scene"]').length, 0)
})

test('fill a slot, set follow, quantize, rename, add a scene: each edit is one "Change clip launcher" undo step', () => {
  load(true)
  assert.equal(launcher(), undefined)
  const before = undoLabels().length
  const quantLabel = q('[data-testid="launcher-quant"]')[0]!.closest('.ui-textfield')?.querySelector('.ui-label')?.textContent
  assert.equal(quantLabel, 'Launch timing')
  pick('[data-testid="launcher-slot-scene1-t1"]', 'c1')
  assert.deepEqual(launcher()!.slots, [{ trackId: 't1', sceneId: 'scene1', clipRef: 'c1' }])
  assert.equal(undoLabels().at(-1), 'Change clip launcher')
  assert.equal(undoLabels().length, before + 1)
  pick('[data-testid="launcher-follow-scene1-t1"]', 'repeat')
  assert.deepEqual(launcher()!.slots[0]!.follow, { kind: 'repeat' })
  pick('[data-testid="launcher-quant"]', '480')
  assert.equal(launcher()!.quant, 480)
  typeInput('[data-testid="launcher-scene-name-scene1"]', 'Intro')
  assert.equal(launcher()!.scenes[0]!.name, 'Intro')
  assert.equal(undoLabels().at(-1), 'Change clip launcher')
  typeInput('[data-testid="launcher-scene-name-scene1"]', 'x'.repeat(80))
  assert.equal(launcher()!.scenes[0]!.name.length, 64, 'scene names cap at 64 characters')
  click('[data-testid="launcher-add-scene"]')
  assert.equal(launcher()!.scenes.length, 2)
  pick('[data-testid="launcher-slot-scene1-t1"]', 'c2')
  assert.equal(launcher()!.slots[0]!.clipRef, 'c2')
  assert.deepEqual(launcher()!.slots[0]!.follow, { kind: 'repeat' }, 'changing the clip keeps the follow action')
  pick('[data-testid="launcher-slot-scene1-t1"]', '')
  assert.equal(launcher()!.slots.length, 0)
  act(() => { store.undo() })
  assert.equal(launcher()!.slots[0]!.clipRef, 'c2')
  click('[data-testid="launcher-remove-scene2"]')
  assert.deepEqual(launcher()!.scenes.map((x) => x.id), ['scene1'])
})

test('unreadable launcher is kept and can be removed', () => {
  load(true)
  const s = { ...music(), launcher: { nope: 1 } } as unknown as Section
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host)))
  assert.equal(q('[data-testid="launcher-remove"]').length, 1)
  assert.deepEqual((music() as unknown as { launcher: unknown }).launcher, { nope: 1 })
  click('[data-testid="launcher-remove"]')
  assert.equal(launcher(), undefined)
})
