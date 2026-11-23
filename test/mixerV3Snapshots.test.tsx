// MIX-v3-snapshots: named mix snapshot pills in the Mix page header (MixerV3.png "Verse A / Chorus B"). Pure model (current
// match, change counts, overflow, next), round-trip with the project, click = one-undo recall, and the two held commands.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { applyMusicCommand } = await import('../src/shared/music/model')
type Section = import('../src/shared/music/model').MusicSection
type Cmd = import('../src/shared/music/model').MusicCommand
const { saveSnapshotCommand, readMixSnapshots, captureMix } = await import('../src/shared/music/mixerSnapshot')
const { snapshotPills, nextPillId, pillTitle, PILL_MAX } = await import('../src/renderer/src/components/music/mixSnapshotPills')
const { SnapshotPills } = await import('../src/renderer/src/components/music/snapshotPanel')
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
const save = (s: Section, id: string, name: string): Section => {
  const r = saveSnapshotCommand(s, id, name)
  assert.equal(r.ok, true)
  return must(s, (r as { command: Cmd }).command)
}
/** Kick + Vox; "Verse A" saved at Vox -6 dB, "Chorus B" at Vox 0 dB and Kick muted; the mix is left at Verse A. */
function verseChorus(): Section {
  let s = must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' })
  s = must(s, { op: 'addTrack', id: 'v', name: 'Vox lead' })
  s = must(s, { op: 'setTrack', id: 'v', gainDb: 0 })
  s = must(s, { op: 'setTrack', id: 'k', mute: true })
  s = save(s, 'ch', 'Chorus B')
  s = must(s, { op: 'setTrack', id: 'v', gainDb: -6 })
  s = must(s, { op: 'setTrack', id: 'k', mute: false })
  s = save(s, 'va', 'Verse A')
  // header order follows the saved list: put Verse A first like the board
  const st = readMixSnapshots(s)
  return must(s, { op: 'setMixSnapshots', store: { ...st, list: [st.list[1], st.list[0]] }, label: 'order' })
}

test('model: pills follow the saved list; the matching mix is current; change counts; overflow; next wraps', () => {
  const s = verseChorus()
  const m = snapshotPills(s)
  assert.deepEqual(m.pills.map((p) => [p.name, p.current, p.changes]), [['Verse A', true, 0], ['Chorus B', false, 2]])
  assert.equal(m.currentName, 'Verse A')
  assert.equal(m.more, 0)
  assert.equal(nextPillId(m.pills), 'ch')
  assert.equal(nextPillId([{ ...m.pills[0], current: false }, m.pills[1]]), 'va', 'no match: first pill')
  assert.equal(nextPillId([]), null)
  assert.match(pillTitle(m.pills[1], false), /Recall mix "Chorus B": 2 settings change \(Ctrl Z undoes it\)/)
  assert.match(pillTitle(m.pills[0], false), /matches "Verse A"/)
  assert.match(pillTitle(m.pills[0], true), /another version/)
  let many = s
  for (let i = 0; i < PILL_MAX + 1; i++) many = save(many, `x${i}`, `Extra ${i}`)
  const mm = snapshotPills(many)
  assert.equal(mm.pills.length, PILL_MAX)
  assert.equal(mm.more, 3)
  assert.equal(mm.pills.filter((p) => p.current).length, 1, 'only the first matching snapshot is current')
})

test('sealed with the project: snapshots and pills survive a save/load round trip unchanged', () => {
  const s = verseChorus()
  const back = JSON.parse(JSON.stringify(s)) as Section
  assert.deepEqual(readMixSnapshots(back), readMixSnapshots(s))
  assert.deepEqual(snapshotPills(back), snapshotPills(s))
})

const music = (): Section => (store.getState().project as unknown as { music: Section }).music
const loadAndRender = async (): Promise<void> => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: verseChorus() } as never, null) })
  await act(async () => { root.render(h('div', { className: 'mixer' }, h(SnapshotPills, { section: music() }))) })
  await flush()
}
const rerender = async (): Promise<void> => { await act(async () => { root.render(h('div', { className: 'mixer' }, h(SnapshotPills, { section: music() }))) }); await flush() }
const pills = (): HTMLButtonElement[] => [...doc.querySelectorAll<HTMLButtonElement>('[data-testid="mixer-snap-pill"]')]

test('pills: Verse A selected; clicking Chorus B recalls it in one undo step and selects it', async () => {
  await loadAndRender()
  assert.deepEqual(pills().map((b) => b.textContent), ['Verse A', 'Chorus B'])
  assert.equal(pills()[0].getAttribute('aria-pressed'), 'true')
  assert.equal(pills()[1].getAttribute('aria-pressed'), 'false')
  const before = store.getHistory().undo.length
  await act(async () => { pills()[1].click() })
  await rerender()
  assert.equal(store.getHistory().undo.length, before + 1, 'one undo step')
  assert.equal(music().tracks.find((t) => t.id === 'v')?.gainDb, 0)
  assert.equal(music().tracks.find((t) => t.id === 'k')?.mute, true)
  assert.equal(pills()[1].getAttribute('aria-pressed'), 'true')
  assert.equal(readMixSnapshots(music()).list.length, 2, 'recall leaves the list as it is')
})

test('no saved mixes: no pills are drawn', async () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => { store.load({ ...p, music: must(undefined, { op: 'addTrack', id: 'k', name: 'Kick' }) } as never, null) })
  await act(async () => { root.render(h(SnapshotPills, { section: music() })) })
  await flush()
  assert.equal(doc.querySelector('[data-testid="mixer-snap-pills"]'), null)
})

test('held commands: Tools, no shortcut, not exposed; Save adds "Mix N" (one undo), Next recalls the next pill', async () => {
  for (const id of ['music.mixSnapshotSave', 'music.mixSnapshotNext']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
  }
  await loadAndRender()
  const before = store.getHistory().undo.length
  await act(async () => { getBinding('music.mixSnapshotSave')!.run() })
  await flush()
  assert.equal(store.getHistory().undo.length, before + 1)
  assert.equal(readMixSnapshots(music()).list.at(-1)?.name, 'Mix 3')
  assert.equal(doc.querySelector('[data-testid="mixer-snap-msg"]')?.textContent, 'Saved mix "Mix 3".')
  await rerender()
  const verse = captureMix(music())
  await act(async () => { getBinding('music.mixSnapshotNext')!.run() })
  await rerender()
  assert.notDeepEqual(captureMix(music()), verse)
  assert.equal(snapshotPills(music()).currentName, 'Chorus B')
})
