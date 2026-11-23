// NOTES-timeline: point / region notes on the thin NOTES lane of the Music arrangement (click jumps, double-click edits, one undo
// step per edit, hidden until the song has notes), video clip notes as range markers with a tag on the clip's row, held commands
// that carry no note text.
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
const { musicUsesProjectNotes } = await import('../src/shared/music/projectNotes')
const tl = await import('../src/renderer/src/store/timelineNotes')
const mk = await import('../src/renderer/src/store/markerEdits')
const { NotesLane } = await import('../src/renderer/src/components/notes/NotesLane')
const { ClipNoteEditor } = await import('../src/renderer/src/components/notes/ClipNoteEditor')
const NT = await import('../src/renderer/src/components/notes/NotesToggles')
const { NotesToggles } = NT
const tn = await import('../src/renderer/src/store/trackNotes')
const np = await import('../src/renderer/src/store/notesPanel')
const cmds = await import('../src/renderer/src/store/commands')
const { setAdvancedMode } = await import('../src/renderer/src/store/editorMode')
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
const qa = (id: string): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
const SECRET = 'try strings here SECRET-TEXT'
const SR = 48000

const fresh = (timelineNotes?: unknown[]): void => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const music = { ...emptyMusicSection(), tracks: [], ...(timelineNotes ? { timelineNotes } : {}) }
  act(() => store.load({ ...p, music } as never, null, false, null as never))
}
const liveNotes = (): Array<Record<string, unknown>> | undefined => {
  const r = readMusic(store.getState().project.music)
  assert.equal(r.status, 'ok')
  return (r as { section: { timelineNotes?: Array<Record<string, unknown>> } }).section.timelineNotes
}

const jumps: number[] = []
function Harness(): React.JSX.Element | null {
  const s = store.useProjectState()
  const r = readMusic(s.project.music)
  return r.status === 'ok' ? h(NotesLane, { section: r.section, sr: SR, pps: 10, width: 2000, headerW: 120, onJump: (at: number) => jumps.push(at) }) : null
}
const draw = async (): Promise<void> => {
  await act(async () => { root.render(h(Harness)) })
  await flush()
}
const type = async (el: HTMLTextAreaElement, value: string): Promise<void> => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
const click = async (el: HTMLElement): Promise<void> => { await act(async () => { el.click() }) }
const dbl = async (el: HTMLElement): Promise<void> => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true })) }) }

test('pure: chips (region width, point minimum, overlap rows), next note, chip text, lane visibility, apply cleans', () => {
  const notes = [
    { id: 'b', text: 'region', start: 10 * SR, end: 20 * SR },
    { id: 'a', text: 'point', start: 2 * SR },
    { id: 'c', text: 'overlaps b', start: 15 * SR, end: 16 * SR }
  ]
  const chips = tl.laneChips(notes, SR, 10)
  assert.deepEqual(chips.map((c) => [c.id, c.left, c.width, c.point, c.row]), [['a', 20, 51, true, 0], ['b', 100, 100, false, 0], ['c', 150, 24, false, 1]])
  // FIX-NOTES-timeline-review cp1: point chips get a text width (cap 140), capped by the room to the next note, else stacked.
  assert.equal(tl.pointChipWidth(''), 24)
  assert.equal(tl.pointChipWidth('x'.repeat(50)), tl.NOTES_POINT_MAX_W)
  const close = tl.laneChips([{ id: 'p1', text: 'cue VO and a long tail', start: 0 }, { id: 'p2', text: 'next cue', start: 6 * SR }], SR, 10)
  assert.deepEqual(close.map((c) => [c.id, c.width, c.row]), [['p1', 58, 0], ['p2', 70, 0]], 'capped at the next note (60 px - 2 px gap)')
  const tight = tl.laneChips([{ id: 'p1', text: 'cue VO', start: 0 }, { id: 'p2', text: 'next', start: 1 * SR }], SR, 10)
  assert.deepEqual(tight.map((c) => [c.id, c.width, c.row]), [['p1', 57, 0], ['p2', 44, 1]], 'no room for a hit target: whole chip, next row')
  for (const a of tight) for (const b of tight) if (a !== b && a.row === b.row) assert.ok(a.left + a.width <= b.left || b.left + b.width <= a.left, 'no overlap in a row')
  assert.equal(tl.nextTimelineNote(notes, 2 * SR)?.id, 'b')
  assert.equal(tl.nextTimelineNote(notes, 15 * SR), null)
  assert.equal(tl.timelineNoteChipText('first line\nsecond'), 'first line')
  assert.equal(tl.timelineNoteChipText('x'.repeat(80)).length, 60)
  assert.equal(tl.notesLaneShown('auto', 0), false, 'beginner default: no lane until there are notes')
  assert.equal(tl.notesLaneShown('auto', 1), true)
  assert.equal(tl.notesLaneShown('off', 3), false)
  assert.equal(tl.notesLaneShown('on', 0), true)
  const s = emptyMusicSection()
  const r = tl.applyTimelineNotes(s, [{ id: 'n', text: ' hi\u0007 ', start: 5.7, end: 3 }])
  assert.ok(r.ok)
  assert.deepEqual((r as { section: { timelineNotes?: unknown } }).section.timelineNotes, [{ id: 'n', text: 'hi', start: 5 }], 'end before start dropped: point note')
  const empty = tl.applyTimelineNotes(s, [])
  assert.ok(empty.ok && !('timelineNotes' in (empty as { section: object }).section))
})

test('store: add / edit / delete are one undo step each; refusals never carry note text; project stamped', () => {
  fresh()
  assert.equal(tl.addTimelineNote({ start: 0, text: '   ' }), 'Type the note first.')
  assert.equal(tl.addTimelineNote({ id: 'n1', start: 4 * SR, end: 8 * SR, text: SECRET }), null)
  assert.deepEqual(liveNotes(), [{ id: 'n1', text: SECRET, start: 4 * SR, end: 8 * SR, type: 'idea', status: 'open' }])
  assert.equal(musicUsesProjectNotes(store.getState().project.music), true)
  assert.equal(tl.updateTimelineNote('n1', { status: 'done' }), null)
  assert.equal(liveNotes()![0].status, 'done')
  const cleared = tl.updateTimelineNote('n1', { text: '' })
  assert.ok(cleared && !cleared.includes('SECRET'))
  act(() => store.undo())
  assert.equal(liveNotes()![0].status, 'open', 'undo reverts only the status step')
  assert.equal(tl.removeTimelineNote('n1'), null)
  assert.equal(liveNotes(), undefined)
  act(() => store.undo())
  assert.equal(liveNotes()!.length, 1)
  assert.equal(tl.updateTimelineNote('zz', { status: 'done' }), 'That note no longer exists.')
  assert.equal(tl.timelineNoteCount(), 1)
})

test('lane: hidden with no notes; region + point chips; click jumps to the start; double-click edits; Delete removes', async () => {
  fresh()
  await draw()
  assert.equal(q('notes-lane'), null, 'auto: no lane without notes')
  fresh([{ id: 'r', text: SECRET, start: 10 * SR, end: 20 * SR }, { id: 'p', text: 'cue VO', start: 2 * SR }])
  await draw()
  assert.ok(q('notes-lane'))
  const chips = qa('notes-lane-chip')
  assert.deepEqual(chips.map((c) => c.dataset.kind), ['point', 'region'])
  assert.equal(chips[1].textContent, SECRET)
  assert.equal(chips[0].textContent, 'cue VO', 'point chip shows its text')
  assert.ok(parseFloat(chips[0].style.width) > 24, 'point chip wider than the 24 px hit target')
  assert.doesNotMatch(chips[0].getAttribute('aria-label') ?? '', /cue VO/)
  assert.doesNotMatch(chips[1].getAttribute('aria-label') ?? '', /SECRET/, 'aria label says where, not the text')
  jumps.length = 0
  await click(chips[1])
  assert.deepEqual(jumps, [10 * SR])
  await dbl(chips[1])
  await flush()
  assert.ok(q('notes-lane-popover'))
  assert.equal((q('notes-lane-text') as HTMLTextAreaElement).value, SECRET)
  await click(q('notes-lane-delete')!)
  await flush()
  assert.equal(q('notes-lane-popover'), null)
  assert.deepEqual(liveNotes()!.map((n) => n.id), ['p'])
})

test('+ and Add timeline note: draft at the playhead; Done saves a point note; empty draft is dropped; Esc closes', async () => {
  fresh([{ id: 'p', text: 'x', start: 0 }])
  await draw()
  await click(q('notes-lane-add')!)
  await flush()
  assert.ok(q('notes-lane-popover'))
  await click(q('notes-lane-done')!)
  await flush()
  assert.equal(q('notes-lane-popover'), null)
  assert.equal(liveNotes()!.length, 1, 'empty draft dropped')
  await act(async () => { tl.requestAddTimelineNote() })
  await flush()
  assert.equal(tl.getTimelineNotesView().addRequest, null, 'request consumed')
  await type(q('notes-lane-text') as HTMLTextAreaElement, SECRET)
  await click(q('notes-lane-done')!)
  await flush()
  const added = liveNotes()!.find((n) => n.text === SECRET)!
  assert.equal(added.start, 0)
  assert.equal(added.end, undefined, 'no loop: point note')
  await dbl(qa('notes-lane-chip')[0])
  await flush()
  await act(async () => { q('notes-lane-popover')!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  await flush()
  assert.equal(q('notes-lane-popover'), null)
})

test('video clip notes: range marker matching a clip span sits on that row; note-only range marker on the first row', () => {
  const rows = [[{ ref: null, x0: 0, x1: 1 }, { ref: 'c1', x0: 2, x1: 5 }], [{ ref: 'c2', x0: 5, x1: 9 }]]
  assert.equal(mk.clipNoteRow({ t: 5, end: 9 }, rows), 1)
  assert.equal(mk.clipNoteRow({ t: 2, end: 5.004 }, rows), 0)
  assert.equal(mk.clipNoteRow({ t: 0, end: 1 }, rows), -1, 'filler is not a clip')
  assert.equal(mk.clipNoteRow({ t: 2 }, rows), -1)
  assert.equal(mk.isClipNoteMarker({ end: 9 }, 1), true)
  assert.equal(mk.isClipNoteMarker({ end: 9, note: 'reframe' }, -1), true)
  assert.equal(mk.isClipNoteMarker({ end: 9 }, -1), false)
  assert.equal(mk.isClipNoteMarker({ note: 'point marker' }, -1), false)
})

test('clip-note tag shows the note (first line) or the name; Note on clip opens an inline editor whose typing fills the note', async () => {
  assert.equal(mk.clipNoteTagText({ name: 'Note', note: 'reframe for lyric\nsecond line' }), 'reframe for lyric')
  assert.equal(mk.clipNoteTagText({ name: 'Chorus cut' }), 'Chorus cut', 'no note: the name')
  assert.equal(mk.clipNoteTagText({ name: 'Note', note: '   ' }), 'Note')
  assert.equal(mk.clipNoteTagText({ name: 'Note', note: 'y'.repeat(90) }).length, 60)
  await act(async () => { root.render(h('div')) })
  fresh()
  const r = mk.addClipNoteMarker(2, 5)
  assert.ok('id' in r, JSON.stringify(r))
  const id = (r as { id: string }).id
  const marker = (): Record<string, unknown> => (store.getState().project.arrangement.markers ?? []).find((m) => m.id === id) as unknown as Record<string, unknown>
  assert.equal(marker().end, 5)
  assert.equal(marker().name, 'Note')
  assert.ok('error' in mk.addClipNoteMarker(2, 5), 'second note at the same place refused')
  const closed: string[] = []
  function EditorHarness(): React.JSX.Element | null {
    const s = store.useProjectState()
    const m = (s.project.arrangement.markers ?? []).find((x) => x.id === id)
    return m ? h(ClipNoteEditor, { marker: m, left: 0, top: 0, editable: true, onClose: () => closed.push('close'), onOpenMarkers: () => closed.push('markers') }) : null
  }
  await act(async () => { root.render(h(EditorHarness)) })
  await flush()
  assert.ok(q('clip-note-editor'))
  assert.equal(doc.activeElement, q('clip-note-text'), 'the note field has focus, so typing fills the tag')
  await type(q('clip-note-text') as HTMLTextAreaElement, 'reframe for lyric')
  assert.equal(marker().note, 'reframe for lyric')
  assert.equal(mk.clipNoteTagText(marker() as never), 'reframe for lyric')
  await type(q('clip-note-text') as HTMLTextAreaElement, 'reframe for lyric!')
  act(() => store.undo())
  assert.equal(marker().note, undefined, 'typing is one coalesced undo step')
  await click(q('clip-note-done')!)
  assert.deepEqual(closed, ['close'])
  const tv = readFileSync('src/renderer/src/components/TimelineView.tsx', 'utf8')
  assert.match(tv, /\{clipNoteTagText\(m\)\}/, 'the tag renders the note text helper')
  assert.match(tv, /else setClipNoteEdit\(r\.id\)/, 'Note on clip opens the inline editor on the new marker')
})

test('toolbar chips: Notes lane / Badges in Advanced (or Notes panel open), absent in Quick; Notes lane shows the empty lane with +', async () => {
  const off = cmds.registerCommands({
    'notes.toggleLane': { run: () => tl.toggleNotesLane(tl.timelineNoteCount()) },
    'notes.toggleBadges': { run: () => tn.toggleTrackNoteBadges() }
  })
  const badges0 = tn.getTrackNotesView().badges
  try {
    // Start with the lane hidden for a song without notes (earlier tests turned it on).
    if (tl.notesLaneShown(tl.getTimelineNotesView().lane, 0)) tl.toggleNotesLane(0)
    fresh()
    function ToolbarHarness(): React.JSX.Element | null {
      const s = store.useProjectState()
      const r = readMusic(s.project.music)
      if (r.status !== 'ok') return null
      return h('div', null, h(NotesToggles, { noteCount: (r.section.timelineNotes ?? []).length }), h(NotesLane, { section: r.section, sr: SR, pps: 10, width: 2000, headerW: 120, onJump: () => {} }))
    }
    act(() => setAdvancedMode(true))
    await act(async () => { root.render(h(ToolbarHarness)) })
    await flush()
    assert.ok(q('notes-toggle-lane') && q('notes-toggle-badges'), 'both chips in Advanced')
    assert.equal(q('notes-toggle-lane')!.getAttribute('aria-pressed'), 'false')
    assert.equal(q('notes-toggle-lane')!.textContent, 'Notes lane · off')
    assert.equal(q('notes-lane'), null)
    await click(q('notes-toggle-lane')!)
    await flush()
    assert.equal(q('notes-toggle-lane')!.getAttribute('aria-pressed'), 'true')
    assert.ok(q('notes-lane'), 'empty lane shown')
    assert.ok(q('notes-lane-add'), 'with its + so the first note needs no Ctrl K')
    assert.equal(qa('notes-lane-chip').length, 0)
    const badges = tn.getTrackNotesView().badges
    await click(q('notes-toggle-badges')!)
    await flush()
    assert.equal(tn.getTrackNotesView().badges, !badges)
    assert.equal(q('notes-toggle-badges')!.getAttribute('aria-pressed'), String(!badges))
    act(() => setAdvancedMode(false))
    await flush()
    assert.equal(q('notes-toggles'), null, 'Quick mode: only the Notes button')
    act(() => np.openNotesPanel())
    await flush()
    assert.ok(q('notes-toggles'), 'Quick + Notes panel open: chips shown')
    act(() => np.closeNotesPanel())
    assert.equal(NT.notesTogglesShown(false, false), false)
    assert.equal(NT.notesTogglesShown(true, false), true)
    assert.equal(NT.notesTogglesShown(false, true), true)
    assert.match(readFileSync('src/renderer/src/components/music/Arrangement.tsx', 'utf8'), /<NotesToggles noteCount=/)
  } finally {
    act(() => {
      setAdvancedMode(true)
      if (tn.getTrackNotesView().badges !== badges0) tn.toggleTrackNoteBadges()
    })
    off()
  }
})

test('commands are held, have no shortcut and no note text; App / TimelineView bind them; lane is in the arrangement', () => {
  for (const id of ['notes.toggleLane', 'notes.addTimelineNote', 'notes.nextTimelineNote', 'notes.clipNote']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut, undefined)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
    assert.doesNotMatch(`${def!.label} ${def!.description}`, /\$\{/)
  }
  const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
  for (const id of ['toggleLane', 'addTimelineNote', 'nextTimelineNote']) assert.match(app, new RegExp(`'notes\\.${id}': \\{ run:`))
  assert.match(readFileSync('src/renderer/src/components/TimelineView.tsx', 'utf8'), /'notes\.clipNote': \(\) => \{/)
  assert.match(readFileSync('src/renderer/src/components/music/Arrangement.tsx', 'utf8'), /<NotesLane section=\{section\}/)
})
