/**
 * OWNER-ui-fixes-mixer-studio: owner Mixer page / Music Video Advanced bar fixes (2026-11-23 feedback).
 * View ▾ overflow, Snapshots/More single caret, CONSOLE SegmentedControl, Field: none, empty states,
 * unfinished controls stay disabled, Advanced header tools share HeaderToolRow.
 */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })
;(dom.window.HTMLElement.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {}
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { applyMusicCommand } = await import('../src/shared/music/model')
type Section = import('../src/shared/music/model').MusicSection
type Cmd = import('../src/shared/music/model').MusicCommand
const { setMixerConsole } = await import('../src/renderer/src/components/music/mixerConsole')
const { Mixer } = await import('../src/renderer/src/components/music/Mixer')
const { stereoFieldChip } = await import('../src/renderer/src/components/music/stereoFocusModel')
const { TOOLBARS, visibleTools } = await import('../src/shared/toolbarModel')
const store = await import('../src/renderer/src/store/project')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const { createRoot } = await import('react-dom/client')

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

const must = (s: Section | undefined, c: Cmd): Section => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: Section }).section
}
function song(): Section {
  let s = must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 's', name: 'Snare' })
  return s
}
const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const draw = async (): Promise<void> => { await act(async () => { root.render(h(Mixer, { section: music() as never })) }); await flush() }
const load = async (): Promise<void> => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: song() } as never, null) })
  await draw()
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)

test('CP1: View menu is a labelled overflow (not bare ⋯), ≥24px hit class', async () => {
  setMixerConsole('mixing')
  await load()
  const sum = q('mixer-view-menu')!.querySelector('summary')!
  assert.match(sum.textContent ?? '', /View/)
  assert.ok(!/^⋯$/.test((sum.textContent ?? '').trim()), 'no bare ellipsis summary')
  assert.ok(sum.className.includes('mx-view-sum'))
  assert.equal(sum.getAttribute('aria-label'), 'Mixer view options')
})

test('CP2: Snapshots and More are labelled; Field: none when no reading', async () => {
  await load()
  const snap = q('mixer-snapshots')!.querySelector('summary')!
  assert.match(snap.textContent ?? '', /Snapshots/)
  const more = q('mixer-more')!.querySelector('summary')!
  assert.match(more.textContent ?? '', /^More/)
  assert.ok(more.className.includes('mx-more-sum'))
  assert.equal(stereoFieldChip(null, null).text, 'Field: none')
})

test('CP3: CONSOLE primary modes are a shared SegmentedControl with borders', async () => {
  await load()
  const console = q('mixer-console')!
  const seg = console.querySelector('.ui-tabs-segmented')
  assert.ok(seg, 'SegmentedControl present')
  for (const id of ['mixing', 'recording', 'mastering', 'live']) {
    const tab = q(`mixer-console-${id}`)
    assert.ok(tab, id)
    assert.equal(tab!.getAttribute('role'), 'tab')
  }
  assert.equal(q('mixer-console-mixing')!.getAttribute('aria-selected'), 'true')
  const css = readFileSync(new URL('../src/renderer/src/components/music/mixer.css', import.meta.url), 'utf8')
  assert.match(css, /\.mixer \.mx-console \.ui-tabs-segmented \{[^}]*border:/)
})

test('CP8: Loudness history and Master chain empty states; Tools mastering starts at column 1', async () => {
  await load()
  await act(async () => { q('mixer-console-mastering')!.click() })
  await draw()
  assert.ok(q('mixer-loudness-history-empty'), 'loudness empty state')
  assert.ok(q('mixer-master-chain-empty'), 'master chain empty state')
  const css = readFileSync(new URL('../src/renderer/src/components/music/mixer.css', import.meta.url), 'utf8')
  assert.match(css, /mixer-tools-body > :is\(\.mixer-monitor, \.mixer-mastering\)[\s\S]*?grid-column:\s*1\s*\/\s*-1/)
})

test('CP5: unfinished Mixer controls stay disabled with a reason', async () => {
  await load()
  await act(async () => { q('mixer-console-live')!.click() })
  await draw()
  const surface = q('mixer-live-surface') as HTMLButtonElement
  assert.equal(surface.disabled, true)
  assert.match(surface.title, /not built yet/)
  await act(async () => { q('mixer-console-more')!.querySelector('summary')!.click() })
  await flush()
  for (const b of [...doc.querySelectorAll<HTMLButtonElement>('[data-testid="mixer-console-later"]')]) {
    assert.equal(b.disabled, true)
    assert.match(b.title, /not built yet/)
  }
})

test('CP4: Advanced toolbar model exposes the same Save/Import/Text/Effects/Mixer cluster as Quick', () => {
  const quick = visibleTools('montage', 'quick').map((t) => t.id)
  const adv = visibleTools('montage', 'advanced').map((t) => t.id)
  for (const id of ['file.save', 'media.importFiles', 'section.text', 'section.effects', 'view.mixer']) {
    assert.ok(quick.includes(id), `quick has ${id}`)
    assert.ok(adv.includes(id), `advanced has ${id}`)
  }
  assert.ok(adv.includes('media.importFolder') || TOOLBARS.montage.some((t) => t.id === 'media.importFolder'))
  const header = readFileSync(new URL('../src/renderer/src/components/Header.tsx', import.meta.url), 'utf8')
  assert.match(header, /toolRow=\{advancedToolRow\}/)
  assert.match(header, /HeaderMontageStudioBar/)
})
