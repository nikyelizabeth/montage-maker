// MIX-v3-sends-inserts: standard-width strip sends show destination, numeric level and Pre / Post (the toggle is one setSend
// undo step; locked strips refuse); insert chips bypass and reorder in place (one setInserts undo step each, Alt+Up / Alt+Down
// and drag); two held commands move the effect being edited (no shortcut, not exposed to automation).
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
const sendsUi = await import('../src/renderer/src/components/music/mixerSends')
const { newInsert } = await import('../src/shared/audioInserts')
const { clearStripSelection, pickStrip } = await import('../src/renderer/src/store/mixerSelection')
const { setMixerWide } = await import('../src/renderer/src/store/mixerView')
const { Mixer } = await import('../src/renderer/src/components/music/Mixer')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { getBinding } = await import('../src/renderer/src/store/commands')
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
/** Kick (EQ, Comp, Gate; post send to Reverb, pre send to Delay), Locked (pre send to Reverb, locked), Reverb + Delay returns. */
function song(): Section {
  let s = must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 'l', name: 'Locked' })
  s = must(s, { op: 'addTrack', id: 'r', name: 'Reverb', type: 'aux' })
  s = must(s, { op: 'addTrack', id: 'd', name: 'Delay', type: 'aux' })
  s = must(s, { op: 'setInserts', target: 'k', inserts: [newInsert('eq1', 'eq'), newInsert('cmp1', 'compressor'), newInsert('g1', 'gate')] })
  s = must(s, { op: 'setSend', trackId: 'k', send: { id: 'ks', to: 'r', level: -18, post: true } })
  s = must(s, { op: 'setSend', trackId: 'k', send: { id: 'kd', to: 'd', level: -6.5, post: false } })
  s = must(s, { op: 'setSend', trackId: 'l', send: { id: 'ls', to: 'r', level: -3, post: false } })
  s = must(s, { op: 'setTrack', id: 'l', locked: true })
  return s
}

test('model: send rows carry destination, level text, pre/post; slots fold extra sends into "+n"; Pre/Post is one setSend', () => {
  const k = song().tracks.find((t) => t.id === 'k')!
  const nameOf = (id: string): string => ({ r: 'Reverb', d: 'Delay' } as Record<string, string>)[id] ?? id
  const rows = sendsUi.sendRowsView(k.sends, nameOf)
  assert.deepEqual(rows.map((r) => [r.name, r.db, r.post]), [['Reverb', '-18.0', true], ['Delay', '-6.5', false]])
  assert.ok(rows[0]!.fill > 0 && rows[0]!.fill < rows[1]!.fill)
  const three = [...rows, { ...rows[0]!, key: 'x', name: 'Room' }]
  const slots = sendsUi.sendRowSlots(three)
  assert.equal(slots.length, 2)
  assert.deepEqual(slots[1], { key: 'more', more: 2, names: ['Delay', 'Room'] })
  assert.deepEqual(sendsUi.sendRowSlots([]), [null, null])
  const cmd = sendsUi.prePostCommand('k', k.sends![0]!)
  assert.deepEqual(cmd, { op: 'setSend', trackId: 'k', send: { ...k.sends![0]!, post: false } })
})

const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const draw = async (): Promise<void> => { await act(async () => { root.render(h(Mixer, { section: music() as never })) }); await flush() }
const load = async (): Promise<void> => {
  await act(async () => { clearStripSelection(); setMixerWide(true) })
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: song() } as never, null) })
  await draw()
}
const strip = (id: string): HTMLElement => doc.querySelector<HTMLElement>(`[data-testid="mixer-strip"][data-track-id="${id}"]`)!
const inStrip = (id: string, tid: string): HTMLElement[] => [...strip(id).querySelectorAll<HTMLElement>(`[data-testid="${tid}"]`)]
const clickEl = async (el: HTMLElement): Promise<void> => { await act(async () => { el.click() }); await draw() }
const undoLen = (): number => store.getHistory().undo.length

test('strip sends: destination + numeric level + Pre/Post; the toggle is one undo step; locked strip refuses', async () => {
  await load()
  const rows = inStrip('k', 'mixer-send')
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map((r) => r.querySelector('.mx-send-dest')!.textContent), ['Reverb', 'Delay'])
  assert.deepEqual(rows.map((r) => r.querySelector('.mx-send-db')!.textContent), ['-18.0', '-6.5'])
  assert.deepEqual(inStrip('k', 'mixer-send-prepost').map((b) => b.textContent), ['Post', 'Pre'])
  const before = JSON.stringify(music())
  const undo = undoLen()
  await clickEl(inStrip('k', 'mixer-send-prepost')[0]!)
  assert.equal(music().tracks.find((t) => t.id === 'k')!.sends![0]!.post, false)
  assert.equal(undoLen(), undo + 1, 'one undo step')
  assert.equal(inStrip('k', 'mixer-send-prepost')[0]!.textContent, 'Pre')
  await act(async () => { store.undo() })
  await draw()
  assert.equal(JSON.stringify(music()), before, 'undo restores Post')
  const lockedPp = inStrip('l', 'mixer-send-prepost')[0] as HTMLButtonElement
  assert.equal(lockedPp.disabled, true)
  assert.match(lockedPp.title, /locked/)
  // the row opens that send's level in the effects dialog (the one send editor)
  await clickEl(inStrip('k', 'mixer-send-open')[1]!)
  assert.ok(doc.querySelector('[data-testid="send-row"][data-send-id="kd"]'), 'effects dialog shows the Delay send')
})

test('narrow strips keep the plain send bars (no detail rows)', async () => {
  await load()
  await act(async () => { setMixerWide(false) })
  await draw()
  assert.equal(inStrip('k', 'mixer-send').length, 0)
  await act(async () => { setMixerWide(true) })
})

test('insert chips: BYP and Alt+Up / Alt+Down / drag reorder are one setInserts undo step each', async () => {
  await load()
  const ids = (): string[] => music().tracks.find((t) => t.id === 'k')!.inserts!.map((i) => i.id)
  const byp = inStrip('k', 'mixer-chip-bypass')
  assert.equal(byp.length, 3)
  let undo = undoLen()
  await clickEl(byp[1]!)
  assert.equal(music().tracks.find((t) => t.id === 'k')!.inserts![1]!.bypass, true)
  assert.equal(undoLen(), undo + 1)
  assert.equal(store.getHistory().undo.at(-1)!.label, 'Bypass insert')
  assert.ok(inStrip('k', 'mixer-chip')[1]!.classList.contains('off'), 'bypassed chip looks off')
  // Alt+Down on the EQ chip
  undo = undoLen()
  const eqChip = inStrip('k', 'mixer-chip-open')[0]!
  await act(async () => { eqChip.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })) })
  await draw()
  assert.deepEqual(ids(), ['cmp1', 'eq1', 'g1'])
  assert.equal(undoLen(), undo + 1)
  // plain ArrowDown does nothing; Alt+Up at the top does nothing
  await act(async () => { inStrip('k', 'mixer-chip-open')[0]!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
  await act(async () => { inStrip('k', 'mixer-chip-open')[0]!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true })) })
  await draw()
  assert.deepEqual(ids(), ['cmp1', 'eq1', 'g1'])
  assert.equal(undoLen(), undo + 1)
  // drag the gate onto the first chip
  const chips = inStrip('k', 'mixer-chip')
  const ev = (type: string): Event => new dom.window.Event(type, { bubbles: true, cancelable: true })
  await act(async () => { chips[2]!.dispatchEvent(ev('dragstart')) })
  await act(async () => { inStrip('k', 'mixer-chip')[0]!.dispatchEvent(ev('dragover')) })
  await act(async () => { inStrip('k', 'mixer-chip')[0]!.dispatchEvent(ev('drop')) })
  await draw()
  assert.deepEqual(ids(), ['g1', 'cmp1', 'eq1'])
  assert.equal(undoLen(), undo + 2)
  await act(async () => { store.undo() })
  assert.deepEqual(ids(), ['cmp1', 'eq1', 'g1'], 'one undo takes back the drag')
})

test('held commands: Move effect earlier / later (no shortcut, not exposed) move the selected track\'s effect', async () => {
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ['music.fxMoveEarlier', 'music.fxMoveLater']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(exposed.includes(`"${id}"`), false)
  }
  await load()
  await act(async () => { pickStrip('k', false) })
  await draw()
  const undo = undoLen()
  await act(async () => { getBinding('music.fxMoveLater')!.run() })
  const ids = music().tracks.find((t) => t.id === 'k')!.inserts!.map((i) => i.id)
  assert.deepEqual(ids, ['cmp1', 'eq1', 'g1'], 'first effect of the selected track moved later')
  assert.equal(undoLen(), undo + 1)
  // the target is now the compressor (first effect): already first, so Earlier is a no-op without an undo step
  await act(async () => { getBinding('music.fxMoveEarlier')!.run() })
  assert.deepEqual(music().tracks.find((t) => t.id === 'k')!.inserts!.map((i) => i.id), ['cmp1', 'eq1', 'g1'])
  assert.equal(undoLen(), undo + 1)
})
