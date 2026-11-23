// NOTES-track-v2: several typed notes per music track, an open-count badge on header / mixer / inspector that opens one popover,
// the legacy strip note shown (never migrated or deleted), one undo step per edit, held commands that carry no note text.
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
const tn = await import('../src/renderer/src/store/trackNotes')
const { TrackNotesButton } = await import('../src/renderer/src/components/notes/TrackNotesButton')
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
const SECRET = 'Double the chorus SECRET-TEXT'

const track = (id: string, extra: Record<string, unknown> = {}) => ({ id, type: 'audio', name: id === 'a' ? 'Vox lead' : 'Bass', gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra })
const fresh = (a: Record<string, unknown> = {}): void => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  const music = { ...emptyMusicSection(), tracks: [track('a', a), track('b')] }
  act(() => store.load({ ...p, music } as never, null, false, null as never))
}
const live = (id = 'a') => {
  const r = readMusic(store.getState().project.music)
  assert.equal(r.status, 'ok')
  return (r as { section: { tracks: Array<Record<string, unknown>> } }).section.tracks.find((t) => t.id === id)!
}

/** Re-reads the live track on every store change (like the arrangement does). */
function Harness({ surface }: { surface: 'header' | 'mixer' | 'inspector' }): React.JSX.Element | null {
  const s = store.useProjectState()
  const r = readMusic(s.project.music)
  const t = r.status === 'ok' ? r.section.tracks.find((x) => x.id === 'a') : undefined
  return t ? h(TrackNotesButton, { track: t, surface }) : null
}
const draw = async (surface: 'header' | 'mixer' | 'inspector'): Promise<void> => {
  await act(async () => { root.render(h(Harness, { surface })) })
  await flush()
}
const type = async (el: HTMLTextAreaElement, value: string): Promise<void> => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
const choose = async (el: HTMLSelectElement, value: string): Promise<void> => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
}
const click = async (el: HTMLElement): Promise<void> => { await act(async () => { el.click() }) }

test('pure: rows list v2 notes then the legacy note; badge counts open ones; apply cleans and removes', () => {
  const t = { note: 'old strip note', trackNotes: [{ id: 'n1', type: 'idea' as const, status: 'open' as const, text: 'x' }, { id: 'n2', type: 'change' as const, status: 'done' as const, text: 'y' }] }
  assert.deepEqual(tn.trackNoteRows(t).map((r) => [r.id, r.legacy ?? false]), [['n1', false], ['n2', false], ['legacy', true]])
  assert.equal(tn.trackOpenNotes(t), 2, 'n1 + legacy; done notes do not count')
  assert.equal(tn.trackOpenNotes({}), 0)
  assert.equal(tn.trackNoteTypesSummary(t), 'Idea + Other')
  const s = { ...emptyMusicSection(), tracks: [track('a')] } as never
  const r = tn.applyTrackNotes(s, 'a', [{ id: 'n1', type: 'idea', status: 'open', text: '  hi\u0007 ' }, { id: 'n1', type: 'mix', status: 'open', text: 'dup' }])
  assert.ok(r.ok)
  assert.deepEqual((r as { section: { tracks: Array<{ trackNotes?: unknown }> } }).section.tracks[0].trackNotes, [{ id: 'n1', type: 'idea', status: 'open', text: 'hi' }])
  const empty = tn.applyTrackNotes(s, 'a', [])
  assert.ok(empty.ok && !('trackNotes' in (empty as { section: { tracks: object[] } }).section.tracks[0]))
  assert.deepEqual(tn.applyTrackNotes(s, 'zz', []), { ok: false, reason: 'no such track' })
})

test('store: add / status / text / delete are one undo step each; legacy note kept; refusals never carry note text', () => {
  fresh({ note: 'legacy words' })
  assert.equal(tn.addTrackNote('a', { type: 'change', text: '   ' }), 'Type the note first.')
  assert.equal(tn.addTrackNote('a', { id: 'n1', type: 'change', text: SECRET }), null)
  assert.deepEqual((live().trackNotes as Array<{ id: string; text: string; status: string }>).map((n) => [n.id, n.text, n.status]), [['n1', SECRET, 'open']])
  assert.equal(live().note, 'legacy words', 'legacy note is never migrated or deleted')
  assert.equal(musicUsesProjectNotes(store.getState().project.music), true, 'project will be stamped requires project-notes')
  assert.equal(tn.updateTrackNote('a', 'n1', { status: 'done' }), null)
  assert.equal((live().trackNotes as Array<{ status: string }>)[0].status, 'done')
  const cleared = tn.updateTrackNote('a', 'n1', { text: '' })
  assert.ok(cleared && !cleared.includes('SECRET'))
  assert.equal((live().trackNotes as Array<{ text: string }>)[0].text, SECRET)
  act(() => store.undo())
  assert.equal((live().trackNotes as Array<{ status: string }>)[0].status, 'open', 'undo reverts only the status step')
  assert.equal(tn.removeTrackNote('a', 'n1'), null)
  assert.equal(live().trackNotes, undefined)
  act(() => store.undo())
  assert.equal((live().trackNotes as unknown[]).length, 1)
  // Legacy row: text edits go through setTrack { note }, type/status are fixed.
  assert.equal(tn.updateTrackNote('a', 'legacy', { text: 'legacy edited' }), null)
  assert.equal(live().note, 'legacy edited')
  assert.match(tn.updateTrackNote('a', 'legacy', { status: 'done' }) ?? '', /no type or status/)
  assert.equal(tn.updateTrackNote('a', 'missing', { status: 'done' }), 'That note no longer exists.')
})

test('header badge: hidden at 0, shows open count with aria label, opens the popover; legacy row type/status disabled', async () => {
  fresh()
  await draw('header')
  assert.equal(q('track-notes-header'), null, 'no notes: no badge')
  fresh({ note: 'legacy words', trackNotes: [{ id: 'n1', type: 'change', status: 'open', text: SECRET }, { id: 'n2', type: 'mix', status: 'done', text: 'done one' }] })
  await draw('header')
  const badge = q('track-notes-header') as HTMLButtonElement
  assert.equal(badge.textContent, '2')
  assert.equal(badge.getAttribute('aria-label'), '2 open notes on Vox lead')
  assert.equal(badge.getAttribute('aria-expanded'), 'false')
  await click(badge)
  await flush()
  const pop = q('track-notes-popover')!
  assert.equal(pop.getAttribute('role'), 'dialog')
  assert.equal(q('track-notes-chip')!.textContent, 'Change later')
  const rows = qa('track-note-row')
  assert.equal(rows.length, 3)
  const legacy = rows.find((r) => r.dataset.legacy === 'true')!
  assert.equal((legacy.querySelector('[data-testid="track-note-type"]') as HTMLSelectElement).disabled, true)
  assert.equal((legacy.querySelector('[data-testid="track-note-status"]') as HTMLSelectElement).disabled, true)
  assert.match((legacy.querySelector('[data-testid="track-note-status"]') as HTMLSelectElement).title, /no type or status/)
  // Mark n1 done from the popover: badge count drops to 1 (legacy).
  await choose(rows[0].querySelector('[data-testid="track-note-status"]') as HTMLSelectElement, 'done')
  await flush()
  assert.equal((q('track-notes-header') as HTMLElement).textContent, '1')
  // Esc closes and returns focus to the badge.
  await act(async () => { q('track-notes-popover')!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  await flush()
  assert.equal(q('track-notes-popover'), null)
  assert.equal(doc.activeElement, q('track-notes-header'))
})

test('inspector entry is always there; + Add note drafts until text is typed; Done saves it as one step', async () => {
  fresh()
  await draw('inspector')
  const entry = q('track-notes-inspector') as HTMLButtonElement
  assert.equal(entry.textContent, 'Notes · add a note')
  await click(entry)
  await flush()
  assert.ok(q('track-note-draft'), 'a track without notes opens on an empty draft')
  assert.equal((q('track-notes-add') as HTMLButtonElement).disabled, true)
  await choose(q('track-note-draft')!.querySelector('[data-testid="track-note-type"]') as HTMLSelectElement, 'lyric')
  await type(q('track-note-draft')!.querySelector('textarea')!, SECRET)
  await click(q('track-notes-done')!)
  await flush()
  assert.equal(q('track-notes-popover'), null)
  assert.deepEqual((live().trackNotes as Array<{ type: string; text: string }>).map((n) => [n.type, n.text]), [['lyric', SECRET]])
  assert.equal((q('track-notes-inspector') as HTMLElement).textContent, 'Notes · 1 open')
})

test('badges toggle hides header/mixer badges but not the inspector; Track notes… opens the header popover of the selection', async () => {
  fresh({ trackNotes: [{ id: 'n1', type: 'idea', status: 'open', text: 'x' }] })
  await draw('mixer')
  assert.ok(q('track-notes-mixer'))
  await act(async () => { tn.setTrackNoteBadges(false) })
  assert.equal(q('track-notes-mixer'), null)
  await draw('inspector')
  assert.ok(q('track-notes-inspector'))
  await act(async () => { tn.setTrackNoteBadges(true) })
  fresh()
  await draw('header')
  assert.equal(tn.openTrackNotesForSelection(true, null), false)
  assert.equal(tn.openTrackNotesForSelection(false, 'a'), false)
  await act(async () => { assert.equal(tn.openTrackNotesForSelection(true, 'a'), true) })
  await flush()
  assert.ok(q('track-notes-popover'), 'the header shows the popover even when the track has no notes yet')
  assert.equal(tn.getTrackNotesView().request, null, 'request consumed')
})

test('commands are held, have no shortcut and no note text; App binds them', () => {
  for (const id of ['notes.trackNotes', 'notes.toggleBadges']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut, undefined)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
    assert.doesNotMatch(`${def!.label} ${def!.description}`, /\$\{/)
  }
  const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
  assert.match(app, /'notes\.trackNotes': \{ run: \(\) => void openTrackNotesForSelection\(musicShown, musicSelection\(\)\.track\) \}/)
  assert.match(app, /'notes\.toggleBadges': \{ run: \(\) => toggleTrackNoteBadges\(\)/)
  // One implementation, three access points.
  for (const f of ['src/renderer/src/components/music/Arrangement.tsx', 'src/renderer/src/components/music/Mixer.tsx', 'src/renderer/src/components/music/MusicInspector.tsx']) {
    assert.match(readFileSync(f, 'utf8'), /<TrackNotesButton track=\{t(rack)?\} surface="(header|mixer|inspector)" \/>/, f)
  }
})
