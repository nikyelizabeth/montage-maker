// MX-5 (MX5c): the mixer strip's insert and send slots in jsdom. A built-in chip opens the effects dialog with that insert's
// editor open; add / bypass / move / remove are one `setInserts` undo step each; a send level move is one `setSend` step;
// a running plugin chip asks the editor broker (window.api.plugins.editorOpen) for its own editor window.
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
// every other preload call answers "not ok" asynchronously (user presets, plugin list)
const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : stub), apply: () => Promise.resolve({ ok: false }) })
// stub editor broker: records which editor key was asked for
const editorCalls: string[] = []
const plugins = new Proxy({}, { get: (_t, k) => (k === 'editorOpen' ? (key: string) => { editorCalls.push(key); return Promise.resolve({ ok: true }) } : k === 'then' ? undefined : stub) })
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({}, { get: (_t, k) => (k === 'plugins' ? plugins : k === 'then' ? undefined : stub) })

const { createRoot } = await import('react-dom/client')
const store = await import('../src/renderer/src/store/project')
const { StripChips, StripSlotsDialog, openStripSlots, useStripSlots, chipAction } = await import('../src/renderer/src/components/music/InsertStrip')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { newInsert } = await import('../src/shared/audioInserts')
const { newSlot } = await import('../src/shared/plugins/pluginState')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
type Section = import('../src/shared/music/model').MusicSection

const STUB = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Test', version: '1.0.0', format: 'VST3' as const, category: 'effect' as const, layouts: [] }

function section(): Section {
  let s = emptyMusicSection()
  const cmds = [
    { op: 'addTrack', id: 't1', name: 'Vocal' },
    { op: 'addTrack', id: 'r1', name: 'Verb', type: 'aux' },
    { op: 'setInserts', target: 't1', inserts: [newInsert('eq1', 'eq'), newInsert('cmp1', 'compressor')] },
    { op: 'setSend', trackId: 't1', send: { id: 's1', to: 'r1', level: -12, post: true } },
    { op: 'setPluginSlots', target: 't1', slots: [newSlot('p1', STUB)] }
  ]
  for (const c of cmds) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  return s
}
const music = (): Section => (store.getState().project as unknown as { music: Section }).music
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
const click = (el: Element): void => { act(() => { (el as HTMLElement).click() }) }
const flush = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

/** The mixer's wiring in miniature: the strip's chips plus the one effects dialog, both reading the live project. */
function Host(): React.JSX.Element {
  useSyncExternalStore(store.subscribe, store.getState)
  const slots = useStripSlots()
  const s = music()
  const t = s.tracks.find((x) => x.id === 't1')!
  const chips = [...(t.inserts ?? []), { type: 'Mirage Stub Gain', bypass: false, crashed: false, idle: false }]
  return h('div', null,
    h(StripChips, { chain: 't1', name: 'Vocal', inserts: t.inserts, pluginSlots: t.pluginSlots, chips, pluginsOn: true }),
    slots ? h(StripSlotsDialog, {
      key: JSON.stringify(slots), chain: slots.chain, name: 'Vocal', inserts: t.inserts, sends: t.sends, returns: [{ id: 'r1', name: 'Verb' }],
      canSend: true, sampleRate: 48000, focus: slots.focus, onClose: () => openStripSlots(null)
    }) : null)
}

function fresh(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  act(() => store.load({ ...p, music: section() } as never, null))
  act(() => openStripSlots(null))
  act(() => root.render(h(Host)))
}

test('a built-in chip opens the effects dialog with that insert open; edits are one undo step each', () => {
  fresh()
  const chips = q('[data-testid="mixer-chip-open"]')
  assert.equal(chips.length, 3, 'two built-in chips + one plugin chip are buttons')
  assert.equal(q('[data-testid="strip-slots"]').length, 0)
  click(chips[1]!) // the compressor
  assert.equal(q('[data-testid="strip-slots"]').length, 1, 'dialog open')
  const opens = q('[data-testid="insert-open"]')
  assert.deepEqual(opens.map((b) => b.getAttribute('aria-expanded')), ['false', 'true'], 'the clicked insert has its editor open')

  const before = undoLabels().length
  click(q('[data-testid="insert-bypass"]')[0]!)
  assert.equal(music().tracks[0]!.inserts![0]!.bypass, true)
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Bypass insert')

  click(q('button[aria-label^="Move"][aria-label$="down"]')[0]!)
  assert.deepEqual(music().tracks[0]!.inserts!.map((i) => i.id), ['cmp1', 'eq1'])
  assert.equal(undoLabels().length, before + 2)

  click(q('button[aria-label^="Remove"]')[0]!)
  assert.deepEqual(music().tracks[0]!.inserts!.map((i) => i.id), ['eq1'])
  assert.equal(undoLabels().length, before + 3)

  const add = q('[data-testid="insert-add"]')[0] as unknown as HTMLSelectElement
  act(() => {
    add.value = 'reverb'
    add.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  assert.deepEqual(music().tracks[0]!.inserts!.map((i) => i.type), ['eq', 'reverb'])
  assert.equal(undoLabels().length, before + 4)
  act(() => store.undo())
  assert.deepEqual(music().tracks[0]!.inserts!.map((i) => i.type), ['eq'], 'one undo takes back the add')
})

test('the mounted strip: a chip opens the editor and one knob gesture is exactly one setInserts undo step', () => {
  fresh()
  click(q('[data-testid="mixer-chip-open"]')[1]!) // the compressor
  const dial = q('[data-testid="fx-param"] [role="slider"]')[0]
  assert.ok(dial, 'compressor editor knob rendered inside the effects dialog')
  const before = undoLabels().length
  const thr = music().tracks[0]!.inserts![1]!.params[0]
  const key = (type: 'keydown' | 'keyup', k: string): void => { act(() => { dial.dispatchEvent(new dom.window.KeyboardEvent(type, { key: k, bubbles: true })) }) }
  key('keydown', 'ArrowUp'); key('keydown', 'ArrowUp'); key('keydown', 'PageUp')
  assert.equal(undoLabels().length, before, 'nothing committed while the key is held')
  key('keyup', 'PageUp')
  assert.equal(undoLabels().length, before + 1, 'one gesture = one musicCommand = one undo step')
  assert.ok(music().tracks[0]!.inserts![1]!.params[0]! > thr!, 'the first compressor parameter went up')
  act(() => store.undo())
  assert.equal(music().tracks[0]!.inserts![1]!.params[0], thr, 'one undo takes the gesture back')
})

test('effect commands: open the first effect, bypass it (one step), A/B and Save act on the open editor', async () => {
  fresh()
  const { runCommand: run } = await import('../src/renderer/src/store/commands')
  const { COMMANDS } = await import('../src/shared/commands')
  let ran = false
  const runCommand = async (id: string): Promise<void> => { await act(async () => { ran = await run(id) }) }
  for (const id of ['music.fxOpenEditor', 'music.fxBypass', 'music.fxSavePreset', 'music.fxCompareAB']) assert.ok(COMMANDS.some((c) => c.id === id), id)
  // nothing open: Open effect editor opens the first effect of the first sounding track
  await runCommand('music.fxOpenEditor')
  assert.equal(ran, true, 'bound while a mixer strip is on screen')
  await flush()
  assert.deepEqual(q('[data-testid="insert-open"]').map((b) => b.getAttribute('aria-expanded')), ['true', 'false'], 'the EQ editor is open')
  const before = undoLabels().length
  await runCommand('music.fxBypass')
  assert.equal(music().tracks[0]!.inserts![0]!.bypass, true, 'the open effect is bypassed')
  assert.equal(undoLabels().length, before + 1)
  assert.equal(undoLabels().at(-1), 'Bypass insert')
  // A/B: the open editor switches to B (B starts as a copy: no change, no step)
  await runCommand('music.fxCompareAB')
  await flush()
  assert.equal(q('[data-testid="fx-ab"]')[0]!.textContent, 'B')
  // Save effect preset…: the open editor shows its name field
  await runCommand('music.fxSavePreset')
  await flush()
  assert.equal(q('.fx-save').length, 1, 'the preset name form is shown')
  assert.equal(undoLabels().length, before + 1, 'A/B to a copy and opening the save form change nothing')
  // the editor of another effect is opened by the dialog: the commands follow it
  click(q('[data-testid="insert-open"]')[1]!)
  await runCommand('music.fxBypass')
  assert.equal(music().tracks[0]!.inserts![1]!.bypass, true, 'the compressor (now open) is bypassed')
  // closed dialog + a pending action: the editor opens and takes it
  act(() => openStripSlots(null))
  await flush()
  assert.equal(q('[data-testid="strip-slots"]').length, 0)
  await flush()
  await runCommand('music.fxCompareAB')
  await flush()
  assert.equal(q('[data-testid="strip-slots"]').length, 1, 'A/B opened the dialog')
  assert.equal(q('[data-testid="fx-ab"]')[0]!.textContent, 'B', 'and switched the editor it opened')
})

test('a send level move is one setSend undo step; pre/post toggles; the clicked send is focused', () => {
  fresh()
  act(() => openStripSlots('t1', { send: 's1' }))
  const range = q('[data-testid="send-row"] input[type="range"]')[0] as unknown as HTMLInputElement
  assert.ok(range, 'send level slider')
  assert.equal(doc.activeElement, range, 'focus on the clicked send')
  const before = undoLabels().length
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  for (const v of ['-10', '-8', '-6']) {
    act(() => {
      setter.call(range, v)
      range.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
  }
  assert.equal(undoLabels().length, before, 'nothing committed while moving')
  act(() => { range.dispatchEvent(new dom.window.PointerEvent('pointerup', { bubbles: true })) })
  assert.equal(music().tracks[0]!.sends![0]!.level, -6)
  assert.equal(undoLabels().length, before + 1, 'one gesture = one undo step')

  click(q('[data-testid="send-post"]')[0]!)
  assert.equal(music().tracks[0]!.sends![0]!.post, false)
  assert.equal(undoLabels().length, before + 2)
  assert.equal(music().tracks.find((x) => x.id === 'r1')?.type, 'aux', 'the return is unchanged')
})

test('focus on open: the clicked insert from a chip, "+ Insert" from the empty row or the dialog top, never the Section toggle', () => {
  fresh()
  click(q('[data-testid="mixer-chip-open"]')[1]!) // the compressor
  const row = (doc.activeElement as HTMLElement | null)?.closest('[data-testid="insert-item"]') as HTMLElement | null
  assert.equal(doc.activeElement?.getAttribute('data-testid'), 'insert-open', 'the insert name button')
  assert.equal(row?.dataset.insertId, 'cmp1', 'of the clicked insert')
  act(() => openStripSlots(null))
  act(() => openStripSlots('t1'))
  assert.equal(doc.activeElement?.getAttribute('data-testid'), 'insert-add', 'opened at the top: + Insert')
})

test('a refused send shows its reason at the top of the body, before the Inserts section', () => {
  fresh()
  // jsdom has no scrollIntoView: record calls
  const scrolled: { id: string | null; opts: unknown }[] = []
  ;(dom.window.HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView = function (this: HTMLElement, opts: unknown) { scrolled.push({ id: this.getAttribute('data-testid'), opts }) }
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const r2 = createRoot(box)
  // the return's own dialog offers itself as a send target: the model refuses a send to itself
  act(() => r2.render(h(StripSlotsDialog, { chain: 'r1', name: 'Verb', inserts: [newInsert('cmp9', 'compressor')], sends: [], returns: [{ id: 'r1', name: 'Verb' }], canSend: true, sampleRate: 48000, focus: { insert: 'cmp9' }, onClose: () => {} })))
  const add = q('[data-testid="send-add"] select, select[data-testid="send-add"]')[0] as unknown as HTMLSelectElement
  assert.ok(add, 'add send select')
  act(() => {
    add.value = 'r1'
    add.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  const refused = q('[data-testid="strip-slots-refused"]')[0]
  assert.ok(refused, 'refusal shown')
  const inserts = q('[data-testid="strip-slots"] [data-testid="insert-strip"]')[0]!
  assert.ok(refused.compareDocumentPosition(inserts) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'refusal comes before the Inserts')
  assert.deepEqual(scrolled, [{ id: 'strip-slots-refused', opts: { block: 'nearest' } }], 'the refusal scrolls itself into view (body may be scrolled down to Sends)')
  delete (dom.window.HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView
  act(() => r2.unmount())
  box.remove()
})

test('a running plugin chip shows its editor through the broker; a crashed one opens Plugins instead', async () => {
  fresh()
  editorCalls.length = 0
  const chips = q('[data-testid="mixer-chip"]')
  assert.equal(chips[2]!.getAttribute('data-action'), 'editor')
  click(q('[data-testid="mixer-chip-open"]')[2]!)
  await flush()
  assert.equal(editorCalls.length, 1, 'broker asked once')
  assert.match(editorCalls[0]!, /p1/, 'for the clicked slot')
  assert.equal(q('[data-testid="strip-slots"]').length, 0, 'no effects dialog for a plugin chip')

  const opts = { pluginsOn: true, editors: true }
  assert.deepEqual(chipAction(2, false, [{ id: 'a' }, { id: 'b' }], ['p1'], { type: 'X', bypass: true, crashed: true }, opts), { kind: 'plugins' })
  assert.deepEqual(chipAction(2, false, [{ id: 'a' }, { id: 'b' }], ['p1'], { type: 'X', bypass: false }, { pluginsOn: false, editors: true }), { kind: 'none' })
  assert.deepEqual(chipAction(0, false, [{ id: 'a' }], [], undefined, opts), { kind: 'slots', insertId: 'a' })
  assert.deepEqual(chipAction(2, true, [], [], undefined, opts), { kind: 'slots' })
})
