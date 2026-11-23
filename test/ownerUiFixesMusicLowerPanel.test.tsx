// OWNER-ui-fixes-music-lower-panel: Clip vs Song split, shared body padding, empty states, keyboard switches.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLSelectElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'ResizeObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k] ?? class { observe() {} unobserve() {} disconnect() {} }, configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { MusicInspector } = await import('../src/renderer/src/components/music/MusicInspector')
const { DrumEditor } = await import('../src/renderer/src/components/music/DrumEditor')
const { ClipLauncherPanel } = await import('../src/renderer/src/components/music/ClipLauncherPanel')
const { OnScreenKeyboard } = await import('../src/renderer/src/components/music/OnScreenKeyboard')
const { PianoRoll } = await import('../src/renderer/src/components/music/PianoRoll')
const { LowerPanelBody } = await import('../src/renderer/src/components/music/LowerPanelBody')
const { emptyMusicSection } = await import('../src/shared/music/model')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const { setSelectedClips } = await import('../src/renderer/src/store/musicSelection')
type Section = import('../src/shared/music/model').MusicSection

const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const q = (sel: string) => [...doc.querySelectorAll(sel)] as HTMLElement[]

function loadMusic(section: Section): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => root.render(null))
  act(() => store.load({ ...p, music: section } as never, null))
}

const clip = (id: string) => ({
  id, media: { kind: 'music' as const, id: 'src' }, sourceStart: 0, length: 48000, start: 0,
  anchor: 'musical' as const, gainDb: 0, fadeIn: 0, fadeOut: 0
})

test('CP1: Clip tab without selection shows Select a clip empty state, never Song fields', () => {
  loadMusic({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1')] }] } as Section)
  act(() => setSelectedClips([]))
  act(() => root.render(h(() => {
    useSyncExternalStore(store.subscribe, store.getState)
    return h(MusicInspector, { section: music(), panel: 'clip' })
  })))
  assert.equal(q('[data-testid="empty-music-clip"]').length, 1)
  assert.equal(q('[data-testid="inspector-song"]').length, 0)
  assert.equal(q('[data-testid="music-inspector"]')[0]?.getAttribute('data-panel'), 'clip')
})

test('CP1: Clip tab with a clip shows clip fields; Song tab shows only SongBody', () => {
  loadMusic({ ...emptyMusicSection(), tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1')] }] } as Section)
  act(() => setSelectedClips(['c1']))
  act(() => root.render(h(() => {
    useSyncExternalStore(store.subscribe, store.getState)
    return h(MusicInspector, { section: music(), panel: 'clip' })
  })))
  assert.equal(q('[data-testid="inspector-clip"]').length, 1)
  assert.equal(q('[data-testid="inspector-song"]').length, 0)
  act(() => root.render(h(() => {
    useSyncExternalStore(store.subscribe, store.getState)
    return h(MusicInspector, { section: music(), panel: 'song' })
  })))
  assert.equal(q('[data-testid="inspector-song"]').length, 1)
  assert.equal(q('[data-testid="inspector-clip"]').length, 0)
  assert.equal(q('[data-testid="music-inspector"]')[0]?.getAttribute('data-panel'), 'song')
  // No General/Song category strip on the Song tab (direct SongBody).
  assert.equal(q('[aria-label="Inspector categories"]').length, 0)
  assert.equal(q('[data-testid="insp-tempo"]').length, 1)
})

test('CP2: LowerPanelBody class is present for shared padding', () => {
  act(() => root.render(h(LowerPanelBody, null, h('span', { 'data-testid': 'inner' }, 'x'))))
  assert.equal(q('[data-testid="lower-panel-body"]').length, 1)
  assert.ok(q('[data-testid="lower-panel-body"]')[0]!.classList.contains('lower-panel-body'))
  const css = readFileSync(join(process.cwd(), 'src/renderer/src/components/music/lowerPanel.css'), 'utf8')
  assert.match(css, /\.lower-panel-body\s*\{[^}]*padding:[^}]*var\(--space-4\)/s)
})

test('CP3: Session empty uses shared EmptyState', () => {
  loadMusic(emptyMusicSection() as Section)
  act(() => root.render(h(ClipLauncherPanel, { section: music() })))
  assert.equal(q('[data-testid="empty-music-session"]').length, 1)
})

test('CP3/6: Drum empty EmptyState + unfinished notice; grid uses --drum-steps when patterned', () => {
  loadMusic(emptyMusicSection() as Section)
  act(() => root.render(h(() => {
    useSyncExternalStore(store.subscribe, store.getState)
    return h(DrumEditor, { section: music() })
  })))
  assert.equal(q('[data-testid="empty-music-drum"]').length, 1)
  assert.equal(q('[data-testid="drum-playback-unfinished"]').length, 1)
  act(() => q('[data-testid="drum-new-pattern"]')[0]!.click())
  assert.equal(q('[data-testid="empty-music-drum"]').length, 0)
  act(() => q('[data-testid="drum-add-row"]')[0]!.click())
  const grid = q('[data-testid="drum-grid"]')[0]
  assert.ok(grid)
  assert.equal(grid!.style.getPropertyValue('--drum-steps'), '16')
})

test('CP4: MIDI empty EmptyState; note list and controllers collapsed by default', () => {
  loadMusic(emptyMusicSection() as Section)
  act(() => root.render(h(PianoRoll, { section: music(), onContext: () => {} })))
  assert.equal(q('[data-testid="empty-music-midi"]').length, 1)
  assert.equal(q('[data-testid="piano-help"]').length, 1)
  act(() => root.render(null))
  // Default-collapsed lists: neither details opens itself (no open= attribute).
  const pianoSrc = readFileSync(join(process.cwd(), 'src/renderer/src/components/music/PianoRoll.tsx'), 'utf8')
  const ctrlSrc = readFileSync(join(process.cwd(), 'src/renderer/src/components/music/MidiControllers.tsx'), 'utf8')
  assert.match(pianoSrc, /data-testid="midi-note-list"/)
  assert.equal(/<details data-testid="midi-note-list" open/.test(pianoSrc), false)
  assert.match(ctrlSrc, /data-testid="midi-controllers"/)
  assert.equal(/<details className="midi-controllers" data-testid="midi-controllers" open/.test(ctrlSrc), false)
  assert.match(pianoSrc, /testId="piano-help"/)
  assert.match(ctrlSrc, /testId="midi-controllers-info"/)
})

test('CP5: Keyboard modes are SegmentedControl; Hold/Computer keys/Latch are Switches', () => {
  act(() => root.render(h(OnScreenKeyboard, { octaves: 2, sink: null, controlSink: null, litPitches: [], midiIn: false, recording: false, trackName: null })))
  assert.equal(q('[data-testid="osk-modes"] [role="tablist"]').length, 1)
  assert.equal(q('[data-testid="osk-mode-keys"]').length, 1)
  assert.equal(q('[data-testid="osk-hold"]')[0]?.getAttribute('role'), 'switch')
  assert.equal(q('[data-testid="osk-computer-keys"]')[0]?.getAttribute('role'), 'switch')
  assert.equal(q('[data-testid="osk-latch"]')[0]?.getAttribute('role'), 'switch')
})
