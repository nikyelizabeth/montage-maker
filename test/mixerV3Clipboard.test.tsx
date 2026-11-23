// MIX-v3-customize-clipboard: strip settings clipboard + Paste special (pure plan: parts, skips, one batch) and the Mix page
// More ▾ / Customize mixer panel (view preferences only: no project change, no undo step; unbuilt options disabled), plus the
// four held commands (no shortcut, not exposed to automation).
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
const model = await import('../src/renderer/src/components/music/mixerClipboardModel')
const ui = await import('../src/renderer/src/components/music/mixerCustomize')
const { pickStrip, clearStripSelection } = await import('../src/renderer/src/store/mixerSelection')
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
const COMP = { id: 'c1', type: 'compressor', bypass: false, mix: 1, params: [-24, 4, 12, 150, 6, 2] }
/** Kick (source: -4 dB, pan -0.5, trim +3, polarity, compressor, send to Reverb, out to Drum bus, colour, note), Snare, Locked, Reverb (aux), Drum bus. */
function song(): Section {
  let s = must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 's', name: 'Snare' })
  s = must(s, { op: 'addTrack', id: 'l', name: 'Locked' })
  s = must(s, { op: 'addTrack', id: 'r', name: 'Reverb', type: 'aux' })
  s = must(s, { op: 'addTrack', id: 'b', name: 'Drum bus', type: 'bus' })
  s = must(s, { op: 'setTrack', id: 'k', gainDb: -4, pan: -0.5, inputTrimDb: 3, invert: true, color: '#ff8800', note: 'private words' })
  s = must(s, { op: 'setInserts', target: 'k', inserts: [COMP as never] })
  s = must(s, { op: 'setSend', trackId: 'k', send: { id: 'ks', to: 'r', level: -12, post: true } })
  s = must(s, { op: 'setOutput', id: 'k', to: 'b' })
  s = must(s, { op: 'setSend', trackId: 's', send: { id: 'ss', to: 'r', level: -3, post: false } })
  s = must(s, { op: 'setTrack', id: 'l', locked: true })
  return s
}
let n = 0
const newId = (): string => `id${++n}`

test('model: copy takes settings (never the note); paste plans one batch, skips locked / looping parts with a reason', () => {
  const s = song()
  const clip = model.copyStrip(s.tracks.find((t) => t.id === 'k')!)
  assert.equal(JSON.stringify(clip).includes('private'), false, 'note never copied')
  assert.deepEqual(clip.sends, [{ to: 'r', level: -12, post: true }])
  const all = new Set(model.PASTE_PARTS)
  const plan = model.pastePlan(s, clip, ['k', 's', 'l', 'b'], all, newId)
  assert.ok(plan.command && plan.command.op === 'batch')
  assert.deepEqual(plan.pasted, ['s', 'l', 'b'], 'source ignored')
  // The model's strip lock refuses fader, pan, trim/polarity, sends and output; effects and colour/icon still paste.
  assert.deepEqual(plan.skipped.filter((k) => k.id === 'l').map((k) => k.part), ['volume', 'pan', 'trim', 'sends', 'output'])
  assert.match(model.skipLine(plan.skipped.find((k) => k.id === 'l')!), /^Locked: Volume \(Locked is locked/)
  assert.ok(plan.skipped.some((k) => k.id === 'b' && k.part === 'output'), 'bus into itself refused, only that part')
  const after = must(s, plan.command!)
  const snare = after.tracks.find((t) => t.id === 's')!
  assert.equal(snare.gainDb, -4)
  assert.equal(snare.pan, -0.5)
  assert.equal(snare.inputTrimDb, 3)
  assert.equal(snare.invert, true)
  assert.equal(snare.color, '#ff8800')
  assert.equal(snare.note, undefined)
  assert.equal(snare.output?.to, 'b')
  assert.deepEqual(snare.sends?.map((x) => [x.to, x.level, x.post]), [['r', -12, true]], 'old send replaced')
  assert.equal(snare.inserts?.[0].type, 'compressor')
  assert.notEqual(snare.inserts?.[0].id, 'c1', 'pasted effects get new ids')
  const locked = after.tracks.find((t) => t.id === 'l')!
  const lockedBefore = s.tracks.find((t) => t.id === 'l')!
  assert.deepEqual([locked.gainDb, locked.pan, locked.sends, locked.output], [lockedBefore.gainDb, lockedBefore.pan, lockedBefore.sends, lockedBefore.output], 'locked strip keeps level and routing')
  // Paste special: only Pan
  const pan = model.pastePlan(s, clip, ['s'], new Set(['pan'] as const), newId)
  const s2 = must(s, pan.command!)
  const sn = s2.tracks.find((t) => t.id === 's')!
  assert.equal(sn.pan, -0.5)
  assert.equal(sn.gainDb, s.tracks.find((t) => t.id === 's')!.gainDb, 'volume not pasted')
  assert.equal(sn.sends?.[0].level, -3, 'sends not pasted')
  // nothing to paste
  assert.equal(model.pastePlan(s, clip, ['k'], all, newId).command, null)
  assert.deepEqual(model.LATER_PARTS.map((p) => p.label), ['Plug-ins', 'Automation'])
})

const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const draw = async (): Promise<void> => { await act(async () => { root.render(h(Mixer, { section: music() as never })) }); await flush() }
const load = async (): Promise<void> => {
  ui.resetMixerClipboard()
  clearStripSelection()
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: song() } as never, null) })
  await draw()
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (id: string): Promise<void> => { await act(async () => { q(id)!.click() }); await draw() }
const select = async (...ids: string[]): Promise<void> => { await act(async () => { clearStripSelection(); ids.forEach((id, i) => pickStrip(id, i > 0)) }); await draw() }

test('More ▾: copy needs one strip; paste writes every part in ONE undo step; Ctrl Z restores', async () => {
  await load()
  assert.ok(q('mixer-more'))
  assert.equal((q('mixer-copy-settings') as HTMLButtonElement).disabled, true)
  assert.match(q('mixer-copy-settings')!.title, /Select one strip/)
  assert.equal((q('mixer-paste-settings') as HTMLButtonElement).disabled, true, 'nothing copied: paste not clickable')
  assert.equal((q('mixer-paste-special') as HTMLButtonElement).disabled, true)
  await select('k')
  await click('mixer-copy-settings')
  assert.match(q('mixer-clip-note')!.textContent ?? '', /Copied Kick/)
  await select('s')
  const before = JSON.stringify(music())
  const undo = store.getHistory().undo.length
  await click('mixer-paste-settings')
  assert.equal(store.getHistory().undo.length, undo + 1, 'one undo step')
  assert.equal(music().tracks.find((t) => t.id === 's')!.gainDb, -4)
  await act(async () => { store.undo() })
  await draw()
  assert.equal(JSON.stringify(music()), before, 'undo restores the strip')
})

test('Paste special: only the ticked parts; Plug-ins / Automation are disabled with a reason', async () => {
  await load()
  await select('k')
  await click('mixer-copy-settings')
  await select('s')
  await click('mixer-paste-special')
  assert.ok(q('mixer-paste-special-dialog'))
  const later = [...doc.querySelectorAll<HTMLInputElement>('[data-testid="mixer-paste-part-later"]')]
  assert.equal(later.length, 2)
  for (const c of later) { assert.equal(c.disabled, true); assert.match(c.title, /not built yet/) }
  for (const p of model.PASTE_PARTS) if (p !== 'pan') await click(`mixer-paste-part-${p}`)
  const undo = store.getHistory().undo.length
  await click('mixer-paste-special-go')
  assert.equal(store.getHistory().undo.length, undo + 1)
  const sn = music().tracks.find((t) => t.id === 's')!
  assert.equal(sn.pan, -0.5)
  assert.notEqual(sn.gainDb, -4, 'volume untouched')
  assert.equal(q('mixer-paste-special-dialog'), null, 'dialog closes after paste')
})

test('Customize panel: opens from More, writes the existing view prefs (remembered), no project change; unbuilt options disabled', async () => {
  await load()
  setMixerWide(true)
  await click('mixer-customize-open')
  assert.ok(q('mixer-customize'))
  const before = JSON.stringify(music())
  const undo = store.getHistory().undo.length
  await click('mixer-customize-narrow')
  assert.equal(q('mixer')!.dataset.wide, 'false')
  const eq = q('mixer-customize-eq') as HTMLInputElement
  const was = eq.checked
  await click('mixer-customize-eq')
  assert.equal((q('mixer-customize-eq') as HTMLInputElement).checked, !was)
  assert.equal(JSON.parse(localStorage.getItem('mm.mixerStripSections') ?? '{}').eq, !was, 'remembered for this profile')
  await click('mixer-customize-meter-rms')
  assert.equal(q('mixer-customize-meter-rms')!.getAttribute('aria-pressed'), 'true')
  await click('mixer-customize-console-recording')
  assert.equal(q('mixer')!.dataset.console, 'recording')
  await click('mixer-customize-console-mixing')
  for (const id of ['mixer-customize-advanced', 'mixer-customize-spectrum']) {
    assert.equal((q(id) as HTMLInputElement).disabled, true, id)
    assert.match(q(id)!.title, /not built yet/)
  }
  assert.equal(JSON.stringify(music()), before, 'no project change')
  assert.equal(store.getHistory().undo.length, undo, 'no undo step')
  await click('mixer-customize-close')
  assert.equal(q('mixer-customize'), null)
  setMixerWide(true)
})

test('held commands: no shortcut, not exposed; Customize toggles, copy/paste run on the selection', async () => {
  const ids = ['music.mixerCustomize', 'music.mixerCopySettings', 'music.mixerPasteSettings', 'music.mixerPasteSpecial']
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ids) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(exposed.includes(`"${id}"`), false)
  }
  await load()
  await act(async () => { getBinding('music.mixerCustomize')!.run() })
  await draw()
  assert.ok(q('mixer-customize'))
  await select('k')
  await act(async () => { getBinding('music.mixerCopySettings')!.run() })
  await select('s')
  await act(async () => { getBinding('music.mixerPasteSettings')!.run() })
  await draw()
  assert.equal(music().tracks.find((t) => t.id === 's')!.gainDb, -4)
  await act(async () => { getBinding('music.mixerPasteSpecial')!.run() })
  await draw()
  assert.ok(q('mixer-paste-special-dialog'))
})
