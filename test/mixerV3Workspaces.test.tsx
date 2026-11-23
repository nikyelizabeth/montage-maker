// MIX-v3-workspaces: console workspaces of the Mix page (MixerV3*.png). Pure model (parse, pick/leave focus, banks, vocal names),
// the CONSOLE switcher (layout only: the project and the undo history stay the same), each workspace's panel and chrome
// (Recording / Mastering / Live large M/S/R + mix focus + scenes / Vocal channel list), Esc leaves focus, later consoles are
// disabled labels, and the five held commands (no shortcut, not exposed to automation).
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
const { saveSnapshotCommand } = await import('../src/shared/music/mixerSnapshot')
const model = await import('../src/renderer/src/components/music/mixerConsoleModel')
const { setMixerConsole, mixerConsoleState } = await import('../src/renderer/src/components/music/mixerConsole')
const { mixerNavState } = await import('../src/renderer/src/components/music/mixerNav')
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
/** Kick, Snare, Vox lead, Vox double; scenes "Verse A" (current) and "Chorus B" (Vox lead 0 dB). */
function song(): Section {
  let s = must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 's', name: 'Snare' })
  s = must(s, { op: 'addTrack', id: 'v', name: 'Vox lead' })
  s = must(s, { op: 'addTrack', id: 'd', name: 'Vox double' })
  s = must(s, { op: 'setTrack', id: 'v', gainDb: 0 })
  const ch = saveSnapshotCommand(s, 'ch', 'Chorus B')
  s = must(s, (ch as { command: Cmd }).command)
  s = must(s, { op: 'setTrack', id: 'v', gainDb: -6 })
  const va = saveSnapshotCommand(s, 'va', 'Verse A')
  return must(s, (va as { command: Cmd }).command)
}
const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const draw = async (): Promise<void> => { await act(async () => { root.render(h(Mixer, { section: music() as never })) }); await flush() }
const load = async (): Promise<void> => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: song() } as never, null) })
  await draw()
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const all = (id: string): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
const pick = async (id: string): Promise<void> => { await act(async () => { q(`mixer-console-${id}`)!.click() }); await draw() }

test('model: parse, pick keeps the previous workspace, leave focus, banks of 8, vocal names', () => {
  assert.equal(model.parseConsole('live'), 'live')
  assert.equal(model.parseConsole('drum'), 'mixing', 'unknown / unbuilt console falls back to Mixing')
  assert.equal(model.parseConsole(null), 'mixing')
  const st = model.pickConsole({ id: 'mixing', previous: 'mixing' }, 'recording')
  assert.deepEqual(st, { id: 'recording', previous: 'mixing' })
  assert.equal(model.pickConsole(st, 'recording'), st, 'same id = no change')
  const live = model.pickConsole(st, 'live')
  assert.deepEqual(model.leaveFocus(live), { id: 'recording', previous: 'live' })
  assert.equal(model.leaveFocus(st), st, 'no focus: nothing to leave')
  assert.equal(model.leaveFocus({ id: 'live', previous: 'live' }).id, 'mixing')
  const ch = Array.from({ length: 14 }, (_, i) => ({ id: `t${i}`, number: i + 1 }))
  assert.deepEqual(model.liveBanks(ch).map((b) => [b.label, b.firstId, b.ids.length]), [['1–8', 't0', 8], ['9–14', 't8', 6]])
  assert.deepEqual(model.liveBanks([]), [])
  const names = ['Kick', 'Vox lead', 'Vox double', 'BV harmony', 'Lead vocal', 'Voxel synth', 'Vocals bus', 'Bass'].map((name) => ({ name }))
  assert.deepEqual(model.vocalChannels(names).map((c) => c.name), ['Vox lead', 'Vox double', 'BV harmony', 'Lead vocal', 'Vocals bus'])
  assert.deepEqual(model.PRIMARY_CONSOLES, ['mixing', 'recording', 'mastering', 'live'])
  assert.deepEqual(model.MORE_CONSOLES, ['vocal'])
})

test('switcher: Mixing by default; switching is layout only (project and undo history unchanged) and remembered', async () => {
  setMixerConsole('mixing')
  await load()
  assert.equal(q('mixer')!.dataset.console, 'mixing')
  assert.equal(q('mixer-console-mixing')!.getAttribute('aria-pressed'), 'true')
  assert.equal(q('mixer-console-panel'), null, 'Mixing adds no panel')
  const before = JSON.stringify(music())
  const undo = store.getHistory().undo.length
  for (const id of ['recording', 'mastering', 'live', 'vocal', 'mixing']) {
    await pick(id)
    assert.equal(q('mixer')!.dataset.console, id)
    assert.equal(q(`mixer-console-${id}`)!.getAttribute('aria-pressed'), 'true')
    assert.equal(localStorage.getItem('mm.mixerConsole'), JSON.stringify(id))
  }
  assert.equal(JSON.stringify(music()), before, 'no project change')
  assert.equal(store.getHistory().undo.length, undo, 'no undo step: view state only')
  // later consoles are labels only
  const later = all('mixer-console-later')
  assert.deepEqual(later.map((b) => b.textContent), ['Production', 'Drum', 'Video Audio'])
  for (const b of later) { assert.equal((b as HTMLButtonElement).disabled, true); assert.match(b.title, /not built yet/) }
})

test('Recording and Mastering panels reuse existing commands; master chain is listed', async () => {
  await load()
  await pick('recording')
  assert.equal(q('mixer-console-panel')!.dataset.console, 'recording')
  for (const id of ['mixer-rec-punch', 'mixer-rec-punch-in', 'mixer-rec-punch-out', 'mixer-rec-source', 'mixer-rec-tools', 'mixer-rec-talkback']) assert.ok(q(id), id)
  await pick('mastering')
  assert.equal(q('mixer-console-panel')!.dataset.console, 'mastering')
  assert.match(q('mixer-master-chain')!.textContent ?? '', /No effects on the master yet/)
  assert.ok(q('mixer-master-ref'))
  assert.equal(mixerNavState().open, false, 'Mastering keeps the channel list closed')
})

test('Live: large M/S/R, mix focus hides the Add row and overview, scenes recall in one undo, banks, surface disabled, Esc exits', async () => {
  await load()
  await pick('recording')
  await pick('live')
  const mixer = q('mixer')!
  assert.ok(mixer.classList.contains('mx-big'))
  assert.ok(q('mixer-focus-banner'))
  assert.equal(mixerNavState().open, true, 'Live opens the channel list')
  assert.equal(q('mixer-overview'), null, 'overview steps aside in focus')
  assert.equal((doc.querySelector('.mx-add') as HTMLElement).hidden, true)
  const scenes = all('mixer-live-scene')
  assert.deepEqual(scenes.map((b) => b.textContent), ['Scene · Chorus B', 'Scene · Verse A'])
  assert.equal(scenes[1].getAttribute('aria-pressed'), 'true')
  const undo = store.getHistory().undo.length
  await act(async () => { scenes[0].click() })
  await draw()
  assert.equal(store.getHistory().undo.length, undo + 1, 'scene recall = one undo step')
  assert.equal(music().tracks.find((t) => t.id === 'v')?.gainDb, 0)
  assert.deepEqual(all('mixer-live-bank').map((b) => b.textContent), ['Bank 1–4'])
  assert.equal((q('mixer-live-surface') as HTMLButtonElement).disabled, true)
  assert.match(q('mixer-live-surface')!.title, /not built yet/)
  await act(async () => { doc.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  await draw()
  assert.equal(mixerConsoleState().id, 'recording', 'Esc returns to the previous workspace')
  assert.equal(q('mixer-focus-banner'), null)
  assert.equal(q('mixer')!.classList.contains('mx-big'), false)
})

test('Vocal: channel list + lead/doubles jump + vocal chain', async () => {
  await load()
  await pick('vocal')
  assert.equal(mixerNavState().open, true)
  assert.ok(q('mixer-nav'), 'channel list shown')
  assert.deepEqual(all('mixer-vocal-channel').map((b) => b.textContent), ['3 · Vox lead', '4 · Vox double'])
  await act(async () => { all('mixer-vocal-channel')[1].click() })
  await draw()
  assert.equal(all('mixer-vocal-channel')[1].getAttribute('aria-pressed'), 'true')
  assert.match(q('mixer-vocal-chain')!.title, /Vox double/)
  await pick('mixing')
  assert.equal(mixerNavState().open, false, 'Mixing default: channel list off')
})

test('held commands: Tools, no shortcut, not exposed; each switches the console', async () => {
  const ids = ['music.consoleMixing', 'music.consoleRecording', 'music.consoleMastering', 'music.consoleLive', 'music.consoleVocal']
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ids) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(exposed.includes(`"${id}"`), false)
  }
  await load()
  await act(async () => { getBinding('music.consoleMastering')!.run() })
  await draw()
  assert.equal(q('mixer')!.dataset.console, 'mastering')
  await act(async () => { getBinding('music.consoleMixing')!.run() })
  await draw()
  assert.equal(q('mixer')!.dataset.console, 'mixing')
})
