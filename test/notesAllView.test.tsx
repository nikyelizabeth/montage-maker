// NOTES-all-view: All notes tab of the Notes panel — every track / timeline / clip note in one list, filter by track, type and
// status, tick done (one undo step), Jump; honest locks for notes without a done status; held command without note text.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : bridgeStub)
})

const store = await import('../src/renderer/src/store/project')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const { emptyMusicSection, readMusic } = await import('../src/shared/music/model')
const all = await import('../src/renderer/src/components/notes/allNotes')
const { AllNotesList, setAllNoteDone, jumpToAllNote } = await import('../src/renderer/src/components/notes/AllNotesList')
const tn = await import('../src/renderer/src/store/trackNotes')
const panel = await import('../src/renderer/src/store/notesPanel')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})
const flush = async (): Promise<void> => {
  for (let i = 0; i < 2; i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)) })
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const rowsShown = (): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>('.notes-all-row')]
const click = async (el: HTMLElement): Promise<void> => { await act(async () => { el.click() }) }
const SECRET = 'Double the chorus SECRET-TEXT'

const track = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra })
const fresh = (): void => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const music = {
    ...emptyMusicSection(),
    tracks: [
      track('vox', 'Vox lead', { trackNotes: [{ id: 'n1', type: 'change', status: 'open', text: SECRET }, { id: 'n2', type: 'lyric', status: 'open', text: '"calling" hold one bar' }] }),
      track('bass', 'Bass'),
      track('dr', 'Drums', { trackNotes: [{ id: 'n3', type: 'mix', status: 'done', text: 'Tighten snare gate' }], note: 'old strip note' })
    ],
    timelineNotes: [{ id: 't1', text: 'Try strings bars 17-24', start: 48000 * 30, end: 48000 * 45 }]
  }
  const arrangement = { ...p.arrangement, markers: [{ id: 'm1', t: 4, end: 9, name: 'Clip', color: '#f5a524', note: 'Reframe for lyric' }, { id: 'm2', t: 12, name: 'Point', color: '#f5a524', note: 'not a clip note' }] }
  act(() => store.load({ ...p, music, arrangement } as never, null, false, null as never))
}
const section = () => {
  const r = readMusic(store.getState().project.music)
  assert.equal(r.status, 'ok')
  return (r as { section: NonNullable<Parameters<typeof all.allNoteRows>[0]> }).section
}

test('rows: track notes (incl. legacy strip note), timeline notes, video clip notes (range markers with a note only)', () => {
  fresh()
  const rows = all.allNoteRows(section(), store.getState().project.arrangement.markers)
  assert.deepEqual(rows.map((r) => r.key), ['track:vox:n1', 'track:vox:n2', 'track:dr:n3', 'track:dr:legacy', 'timeline::t1', 'video::m1'])
  const tl = rows.find((r) => r.source === 'timeline')!
  assert.equal(tl.type, 'idea')
  assert.equal(tl.status, 'open')
  assert.equal(tl.detail, 'region')
  const v = rows.find((r) => r.source === 'video')!
  assert.equal(v.type, undefined)
  assert.ok(all.doneLockedReason(v))
  assert.ok(all.doneLockedReason(rows.find((r) => r.legacy)!))
  assert.equal(all.doneLockedReason(tl), null)
  assert.deepEqual(all.allNoteRows(null, undefined), [])
})

test('filters: track / Timeline / Video scope, type, status; stale filters fall back to all', () => {
  fresh()
  const rows = all.allNoteRows(section(), store.getState().project.arrangement.markers)
  assert.deepEqual(all.scopeChips(rows).map((c) => c.label), ['All tracks', 'Vox lead', 'Drums', 'Timeline', 'Video'])
  assert.deepEqual(all.typeChips(rows), ['idea', 'change', 'lyric', 'mix', 'other'])
  const f = (x: Partial<import('../src/renderer/src/components/notes/allNotes').AllNotesFilter>) => all.filterAllNotes(rows, { ...all.ALL_NOTES_FILTER, ...x }).map((r) => r.key)
  assert.deepEqual(f({ scope: 'track:vox' }), ['track:vox:n1', 'track:vox:n2'])
  assert.deepEqual(f({ scope: 'timeline' }), ['timeline::t1'])
  assert.deepEqual(f({ scope: 'video' }), ['video::m1'])
  assert.deepEqual(f({ status: 'done' }), ['track:dr:n3'])
  assert.deepEqual(f({ status: 'open', type: 'change' }), ['track:vox:n1'])
  assert.deepEqual(all.validFilter({ scope: 'track:gone', type: 'instrument', status: 'open' }, rows), { scope: 'all', type: null, status: 'open' })
  assert.equal(all.jumpBlockedReason({ source: 'video' }, true) !== null, true)
  assert.equal(all.jumpBlockedReason({ source: 'video' }, false), null)
  assert.equal(all.jumpBlockedReason({ source: 'timeline' }, true), null)
  assert.notEqual(all.jumpBlockedReason({ source: 'track' }, false), null)
})

test('panel: filter chips narrow the list; tick done is one undo step; locked ticks never write', async () => {
  fresh()
  await act(async () => { root.render(h(AllNotesList, { music: true })) })
  await flush()
  assert.equal(rowsShown().length, 6)
  await click(q('notes-all-scope-track:vox')!)
  assert.equal(rowsShown().length, 2)
  await click(q('notes-all-type-lyric')!)
  assert.equal(rowsShown().length, 1)
  await click(q('notes-all-type-lyric')!) // second click clears the type
  await click(q('notes-all-scope-all')!)
  await click(q('notes-all-status-open')!)
  assert.equal(rowsShown().length, 5)
  await click(q('notes-all-status-open')!)
  assert.equal(rowsShown().length, 6)

  const before = store.getHistory().undo.length
  const tick = q('notes-all-done-track:vox:n1') as HTMLInputElement
  await click(tick)
  await flush()
  const vox = (section().tracks as Array<{ id: string; trackNotes?: Array<{ id: string; status: string }> }>).find((t) => t.id === 'vox')!
  assert.equal(vox.trackNotes!.find((n) => n.id === 'n1')!.status, 'done')
  assert.equal(store.getHistory().undo.length, before + 1)
  assert.equal(q('notes-all-row-track:vox:n1')!.dataset.status, 'done')

  await click(q('notes-all-done-timeline::t1')!)
  await flush()
  assert.equal((section().timelineNotes ?? [])[0].status, 'done')
  assert.equal(store.getHistory().undo.length, before + 2)

  // video clip note and legacy strip note: no done status — the tick does not write
  const n = store.getHistory().undo.length
  await click(q('notes-all-done-video::m1')!)
  await click(q('notes-all-done-track:dr:legacy')!)
  await flush()
  assert.equal(store.getHistory().undo.length, n)
  assert.ok(setAllNoteDone({ key: 'video::m1', source: 'video', id: 'm1', where: 'Video', status: 'open', text: 'x' }, true))
})

test('Jump: video jump disabled in Music with a truthful tooltip; track Jump opens that track’s note popover', async () => {
  fresh()
  await act(async () => { root.render(h(AllNotesList, { music: true })) })
  await flush()
  const vj = q('notes-all-jump-video::m1') as HTMLButtonElement
  assert.equal(vj.disabled, true)
  assert.match(vj.title, /Video or Music Video/)
  const tj = q('notes-all-jump-track:vox:n1') as HTMLButtonElement
  assert.equal(tj.disabled, false)
  await click(tj)
  assert.equal(tn.getTrackNotesView().request?.trackId, 'vox')
  assert.equal(await jumpToAllNote({ key: 'track:vox:n1', source: 'track', id: 'n1', trackId: 'vox', where: 'Vox lead', status: 'open', text: 'x' }, false), false)
})

test('tab is enabled; notes.allNotes opens the panel on All notes; held, no args, no note text in descriptors', () => {
  const src = readFileSync('src/renderer/src/components/notes/NotesPanel.tsx', 'utf8')
  assert.doesNotMatch(src, /All notes \(filters, done, jump\) is not built yet/)
  panel.closeNotesPanel()
  panel.showAllNotes()
  assert.equal(panel.getNotesPanel().open, true)
  assert.equal(panel.getNotesPanel().tab, 'all')
  const def = COMMANDS.find((c) => c.id === 'notes.allNotes')
  assert.ok(def)
  assert.equal(def!.shortcut, undefined)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"notes.allNotes"'), false)
  assert.doesNotMatch(`${def!.label} ${def!.description}`, /\$\{|SECRET/)
  const list = readFileSync('src/renderer/src/components/notes/AllNotesList.tsx', 'utf8')
  assert.doesNotMatch(list, /console\.|<button|<input/)
})
