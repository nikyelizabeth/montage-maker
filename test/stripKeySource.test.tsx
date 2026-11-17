// R12b-strip-sidechain-finish cp2: the Key source picker of the compressor and gate editors (jsdom, live project store).
// A pick sets keyFrom AND Key input = External in ONE setInserts ("Set key source", one undo step); None removes keyFrom; a
// stored key that does not play shows its reason in the picker's tooltip; the strip thumbnail shows a K mark while a key plays.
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
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { InsertStrip } = await import('../src/renderer/src/components/music/InsertStrip')
const { keyedChain, KEY_SOURCE_LABEL } = await import('../src/renderer/src/components/music/fx/insertEditorModel')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { INSERT_PARAMS, fullParams, newInsert } = await import('../src/shared/audioInserts')
const { keyStatus } = await import('../src/shared/music/keyRouting')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection

const KEY_INPUT = INSERT_PARAMS.compressor.findIndex((p) => p.key === 'keySource')

function section(extra: Array<Record<string, unknown>> = []): Section {
  let s = emptyMusicSection()
  const cmds = [
    { op: 'addTrack', id: 'm', name: 'Music' },
    { op: 'addTrack', id: 'v', name: 'Voice' },
    { op: 'addTrack', id: 'f', name: 'Folder', type: 'folder' },
    { op: 'setInserts', target: 'm', inserts: [newInsert('eq1', 'eq'), newInsert('cmp1', 'compressor')] },
    ...extra
  ]
  for (const c of cmds) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  return s
}
const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const comp = () => music().tracks.find((t) => t.id === 'm')!.inserts!.find((x) => x.id === 'cmp1')!
const undoLabels = (): string[] => store.getHistory().undo.map((x) => x.label)

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const q = (sel: string) => [...doc.querySelectorAll(sel)] as HTMLElement[]

function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  const t = music().tracks.find((x) => x.id === 'm')!
  return h(InsertStrip, { target: 'm', name: 'Music', inserts: t.inserts, sampleRate: 48000, initialOpen: 'cmp1' })
}
function fresh(s: Section = section()): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => store.load({ ...p, music: s } as never, null))
  act(() => root.render(h(Host)))
}
const picker = (): HTMLSelectElement => doc.querySelector('[data-testid="fx-key-source"] select') as HTMLSelectElement
const pick = (v: string): void => {
  const el = picker()
  act(() => {
    el.value = v
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
}

test('keyedChain: a track pick sets keyFrom and Key input External; None removes only keyFrom; other inserts refuse', () => {
  const chain = [newInsert('eq1', 'eq'), newInsert('cmp1', 'compressor')]
  const r = keyedChain(chain, 'cmp1', 'v')
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.chain[1]!.keyFrom, 'v')
  assert.equal(fullParams('compressor', r.chain[1]!.params)[KEY_INPUT], 1)
  assert.equal(r.chain[0], chain[0], 'other inserts untouched')
  const n = keyedChain(r.chain, 'cmp1', null)
  assert.ok(n.ok && !('keyFrom' in n.chain[1]!))
  if (n.ok) assert.equal(fullParams('compressor', n.chain[1]!.params)[KEY_INPUT], 1, 'Key input stays External')
  assert.equal(keyedChain(chain, 'eq1', 'v').ok, false)
  assert.equal(KEY_SOURCE_LABEL, 'Set key source')
})

test('the compressor editor shows Key source next to Key input; picking a track is ONE undo step and adds the K mark', () => {
  fresh()
  const el = picker()
  assert.ok(el, 'picker rendered')
  const params = q('[data-testid="fx-editor"] .fx-params > .fx-param').map((x) => x.getAttribute('data-key'))
  assert.equal(params[params.indexOf('keySource') + 1], 'keyFrom', 'Key source sits right after Key input')
  assert.deepEqual([...el.options].map((o) => o.textContent), ['None', 'Voice'], 'no self, no folder')
  assert.equal(q('[data-testid="strip-thumb-key"]').length, 0)
  assert.ok(!el.classList.contains('is-error') && !el.hasAttribute('aria-invalid'), 'no warning state without a key problem')
  const before = undoLabels().length
  pick('v')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Set key source')
  assert.equal(comp().keyFrom, 'v')
  assert.equal(fullParams('compressor', comp().params)[KEY_INPUT], 1, 'Key input switched to External in the same step')
  const mark = q('[data-testid="strip-thumb"]').find((x) => x.hasAttribute('data-keyed'))
  assert.ok(mark && q('[data-testid="strip-thumb-key"]').length === 1, 'K mark on the compressor thumbnail')
  assert.match(mark!.getAttribute('title') ?? '', /key from Voice/)
  act(() => store.undo())
  assert.equal(comp().keyFrom, undefined, 'one undo takes the pick back')
  assert.equal(fullParams('compressor', comp().params)[KEY_INPUT], 0, 'and Key input back to Self')
  assert.equal(q('[data-testid="strip-thumb-key"]').length, 0)
})

test('None removes the key (one step); a stored key that does not play shows why and no K mark', () => {
  fresh()
  pick('v')
  const before = undoLabels().length
  pick('')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(comp().keyFrom, undefined)
  // Hand-edited project: the key names a track that is gone. Kept in the file, not played, reason in the tooltip.
  const s = section()
  const dangling: Section = { ...s, tracks: s.tracks.map((t) => (t.id === 'm' ? { ...t, inserts: t.inserts!.map((x) => (x.id === 'cmp1' ? { ...x, keyFrom: 'gone' } : x)) } : t)) }
  fresh(dangling)
  assert.deepEqual(keyStatus(music(), 'm', 'cmp1'), { from: 'gone', plays: false, reason: 'the key source track does not exist' })
  const box = doc.querySelector('[data-testid="fx-key-source"]') as HTMLElement
  assert.equal(box.getAttribute('data-problem'), 'the key source track does not exist')
  assert.equal(picker().value, 'gone')
  assert.equal(picker().selectedOptions[0]!.textContent, 'Missing track — not playing', 'the whole not-playing text in the closed control')
  assert.match(picker().getAttribute('title') ?? '', /^Not playing: the key source track does not exist/)
  // warning state of the shared field: error border, aria-invalid, the reason as its note (accessible description)
  assert.ok(box.hasAttribute('data-wide'), 'two columns wide so the label fits closed')
  assert.ok(picker().classList.contains('is-error'))
  assert.equal(picker().getAttribute('aria-invalid'), 'true')
  const noteId = picker().getAttribute('aria-describedby')
  assert.ok(noteId)
  assert.equal(doc.getElementById(noteId!)?.textContent, 'The key source track does not exist')
  assert.equal(q('[data-testid="strip-thumb-key"]').length, 0, 'no K mark for a key that does not play')
  // only the open compressor's editor has a picker (the EQ above it takes no key)
  assert.equal(q('[data-testid="fx-key-source"]').length, 1)
})
