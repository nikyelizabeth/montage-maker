// Convolution reverb user IR: the "Import impulse response…" command (Ctrl K) is in the shared registry, opens the effects
// dialog at the convolution reverb when its editor is not on screen, and starts the file picker in that reverb's panel.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useSyncExternalStore } from 'react'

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
// every other preload call answers "not ok"; the file picker records that it was asked and returns nothing (cancelled)
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
const picks: string[] = []
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, {
  get: (_t, k) => (k === 'pickFiles' ? (kind: string) => { picks.push(kind); return Promise.resolve([]) } : k === 'then' ? undefined : stub)
})

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { StripChips, StripSlotsDialog, openStripSlots, useStripSlots } = await import('../src/renderer/src/components/music/InsertStrip')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { newInsert } = await import('../src/shared/audioInserts')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const { runCommand: run } = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')
type Section = import('../src/shared/music/model').MusicSection

function section(): Section {
  let s = emptyMusicSection()
  for (const c of [
    { op: 'addTrack', id: 't1', name: 'Vocal' },
    { op: 'setInserts', target: 't1', inserts: [newInsert('eq1', 'eq'), newInsert('cv1', 'convReverb')] }
  ]) {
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
const q = (sel: string) => [...doc.querySelectorAll(sel)] as HTMLElement[]
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  const slots = useStripSlots()
  const t = music().tracks.find((x) => x.id === 't1')!
  return h('div', null,
    h(StripChips, { chain: 't1', name: 'Vocal', inserts: t.inserts, pluginSlots: t.pluginSlots, chips: t.inserts ?? [], pluginsOn: false }),
    slots ? h(StripSlotsDialog, {
      key: JSON.stringify(slots), chain: slots.chain, name: 'Vocal', inserts: t.inserts, sends: t.sends, returns: [],
      canSend: false, sampleRate: 48000, focus: slots.focus, onClose: () => openStripSlots(null)
    }) : null)
}

test('Import impulse response… is a registered music command findable in Command Search', () => {
  const c = COMMANDS.find((x) => x.id === 'music.fxImportIr')
  assert.ok(c, 'in the shared registry')
  assert.equal(c.label, 'Import impulse response…')
  assert.equal(c.scope, 'music')
  assert.ok(c.needs?.includes('project-writable'), 'needs a writable project (it adds a source)')
})

test('the command opens the convolution reverb editor and starts its file picker; again on an open editor', async () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => store.load({ ...p, music: section() } as never, null))
  act(() => openStripSlots(null))
  act(() => root.render(h(Host)))
  let ran = false
  const runCommand = async (id: string): Promise<void> => { await act(async () => { ran = await run(id) }) }

  // nothing open: the first effect of the track is the EQ, so the command looks for the track's convolution reverb
  await runCommand('music.fxImportIr')
  assert.equal(ran, true, 'bound while a mixer strip is on screen')
  await flush()
  assert.equal(q('[data-testid="strip-slots"]').length, 1, 'the effects dialog opened')
  assert.deepEqual(q('[data-testid="insert-open"]').map((b) => b.getAttribute('aria-expanded')), ['false', 'true'], 'at the convolution reverb')
  assert.equal(q('[data-testid="conv-ir"]').length, 1, 'its impulse response panel is shown')
  assert.deepEqual(picks, ['audio'], 'the panel started the audio file picker as it mounted')

  // the editor is on screen: the command runs the import in place
  await runCommand('music.fxImportIr')
  await flush()
  assert.deepEqual(picks, ['audio', 'audio'])
  assert.equal(q('[data-testid="conv-ir-refused"]').length, 0, 'a cancelled pick shows no refusal')
})
