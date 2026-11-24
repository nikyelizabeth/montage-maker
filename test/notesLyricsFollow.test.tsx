// NOTES-lyrics-follow: a Lyrics document in the Notes panel marks the line the playhead is on (shared cueAt; Music transport in
// Music, preview clock in Video / Music Video) without taking focus or moving the caret; "Insert current time" stamps the caret's
// line as one undo step; the command is held and carries no text; Sync to arrangement is not clickable yet.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame']) {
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
const np = await import('../src/renderer/src/store/notesPanel')
const { NotesPanel, createNotesDocument, insertCurrentTimeInNotes } = await import('../src/renderer/src/components/notes/NotesPanel')
const lf = await import('../src/renderer/src/components/notes/lyricsFollow')
const { documentsOf, setDocumentText } = await import('../src/renderer/src/store/documentsEdits')
const { setMusicPlayhead } = await import('../src/renderer/src/store/musicTransport')
const { setActivePreview } = await import('../src/renderer/src/preview/active')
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
  for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const draw = async (music: boolean): Promise<void> => {
  await act(async () => { root.render(h(NotesPanel, { music })) })
  await flush()
}
const LYRICS = 'Verse 1\n[00:12.40] salt on the window\n[00:16.10] sun on my hands\nChorus\n[00:28.00] and the coast keeps calling'

/** Fresh project with one Lyrics document holding `text`; returns its id. */
const freshLyrics = async (text: string, music: boolean): Promise<string> => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  let id = ''
  await act(async () => {
    store.load(p as never, null, false, null as never)
    np.setNotesDock('docked')
    np.resetNotesDocument()
    np.setNotesTab('document')
    np.openNotesPanel()
    id = createNotesDocument('Lyrics')
    setDocumentText(id, text, 'txt')
  })
  await draw(music)
  return id
}
const atSec = async (s: number): Promise<void> => {
  await act(async () => { setMusicPlayhead(Math.round(s * 48000)) })
  await flush()
}
const current = (): string | null => doc.querySelector('[data-testid="notes-lyrics-follow"] [aria-current="true"]')?.textContent ?? null

test('pure helpers: LRC stamp rounds down, stamps/re-stamps the caret line, current line via cueAt', () => {
  assert.equal(lf.lyricStamp(16_109), '[00:16.10]')
  assert.equal(lf.lyricStamp(-5), '[00:00.00]')
  assert.equal(lf.lyricStamp(3_600_000), '[59:59.99]', 'LRC minutes stop at 59')
  assert.equal(lf.lyricStamp(Number.NaN), '[00:00.00]')
  const a = lf.stampLyricLine('one\ntwo words\nthree', 8, 61_250)
  assert.equal(a.text, 'one\n[01:01.25] two words\nthree')
  assert.equal(a.text.slice(a.caret), 'words\nthree', 'caret stays before the same word')
  const b = lf.stampLyricLine(a.text, a.caret, 5_000)
  assert.equal(b.text, 'one\n[00:05.00] two words\nthree', 'an existing stamp is replaced, not doubled')
  assert.equal(b.text.slice(b.caret), 'words\nthree')
  assert.equal(lf.stampLyricLine('', 0, 1_000).text, '[00:01.00] ')
  assert.equal(lf.stampLyricLine('x\n', 2, 0).text, 'x\n[00:00.00] ', 'empty last line')
  const v = lf.lyricsFollowView(LYRICS, 16_500)
  assert.equal(v.cues.length, 3)
  assert.equal(v.current, 1)
  assert.equal(lf.lyricsFollowView(LYRICS, 1_000).current, -1, 'before the first cue: none')
  assert.equal(lf.lyricsFollowView(LYRICS, 99_000).current, 2)
  assert.equal(lf.playheadToMs({ samples: 96_000, sampleRate: 48_000 }), 2000)
  assert.equal(lf.playheadToMs({ samples: 1, sampleRate: 0 }), 0)
  assert.equal(lf.playheadToMs({ seconds: 1.5 }), 1500)
  // The panel uses the shared cueAt (same timing as the Documents studio), not a second copy.
  assert.match(readFileSync('src/renderer/src/components/notes/lyricsFollow.ts', 'utf8'), /import \{ cueAt, parseLyricCues[^}]*\} from '..\/..\/..\/..\/shared\/documents\/timing'/)
})

test('Music: the playhead line is marked (aria-current) and moves with the transport; Notes documents have no follow list', async () => {
  await freshLyrics(LYRICS, true)
  assert.ok(q('notes-lyrics-follow'), 'timed lines listed')
  assert.equal(doc.querySelectorAll('[data-testid^="notes-lyric-line-"]').length, 3)
  await atSec(0)
  assert.equal(current(), null, 'nothing current before the first cue')
  await atSec(13)
  assert.match(current() ?? '', /salt on the window/)
  await atSec(30)
  assert.match(current() ?? '', /and the coast keeps calling/)
  assert.equal(doc.querySelectorAll('[aria-current="true"]').length, 1, 'exactly one current line')
  assert.ok(doc.querySelector('[data-testid="notes-lyric-line-2"]')!.classList.contains('is-current'))
  // A Notes document shows no follow list and no Insert current time.
  await act(async () => { createNotesDocument('Notes') })
  await draw(true)
  assert.equal(q('notes-lyrics-follow'), null)
  assert.equal(q('notes-insert-time'), null)
  assert.equal(q('notes-lyrics-footer'), null, 'no footer for a Notes document')
})

test('Lyrics actions are a footer pinned outside the scrolling body (visible at 1366x768); current line is not bold', async () => {
  const many = Array.from({ length: 12 }, (_, i) => `[00:${String(10 + i * 3).padStart(2, '0')}.00] line ${i + 1}`).join('\n')
  await freshLyrics(many, true)
  const footer = q('notes-lyrics-footer')!
  assert.ok(footer, 'footer rendered for a Lyrics document')
  assert.ok(footer.contains(q('notes-insert-time')), 'Insert current time is in the footer')
  assert.ok(footer.contains(q('notes-sync-arrangement')), 'Sync to arrangement is in the footer')
  const body = doc.querySelector('.notes-body')!
  assert.equal(body.contains(footer), false, 'footer is not inside the scrolling .notes-body')
  assert.equal(footer.parentElement, body.parentElement, 'footer is a sibling of .notes-body in the panel column')
  assert.ok(body.compareDocumentPosition(footer) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'footer comes after the body')
  // Docs tab: no footer.
  await act(async () => { np.setNotesTab('docs') })
  await flush()
  assert.equal(q('notes-lyrics-footer'), null, 'no footer on the Documents tab')
  const css = readFileSync('src/renderer/src/components/notes/lyricsFollow.css', 'utf8')
  const footerRule = /\.notes-lyrics-actions \{([^}]*)\}/.exec(css)![1]
  assert.match(footerRule, /flex: none/)
  assert.match(footerRule, /background: var\(--panel\)/)
  const currentRule = /li\.is-current \{([^}]*)\}/.exec(css)![1]
  assert.doesNotMatch(currentRule, /font-weight/, 'current line marks with edge + tint only, no reflowing bold')
})

test('following never steals focus or moves the caret while typing', async () => {
  await freshLyrics(LYRICS, true)
  const ta = q('notes-editor') as HTMLTextAreaElement
  ta.focus()
  ta.setSelectionRange(10, 10)
  for (const s of [13, 17, 29, 12.5]) await atSec(s)
  assert.equal(doc.activeElement, q('notes-editor'), 'editor keeps focus')
  assert.equal((q('notes-editor') as HTMLTextAreaElement).selectionStart, 10, 'caret unchanged')
  assert.match(current() ?? '', /salt on the window/)
})

test('Video / Music Video: the preview clock drives the marked line', async () => {
  let t = 16.5
  const subs = new Set<(s: unknown) => void>()
  const fake = { now: () => t, subscribe: (fn: (s: unknown) => void) => { subs.add(fn); fn({ time: t, duration: 60, fps: 30, playing: false }); return () => subs.delete(fn) } }
  await act(async () => { setActivePreview(fake as never) })
  try {
    await freshLyrics(LYRICS, false)
    assert.match(current() ?? '', /sun on my hands/)
    t = 28.2
    await act(async () => { for (const fn of subs) fn({ time: t, duration: 60, fps: 30, playing: true }) })
    await flush()
    assert.match(current() ?? '', /coast keeps calling/)
    // Insert current time uses the preview clock here too.
    const ta = q('notes-editor') as HTMLTextAreaElement
    ta.setSelectionRange(0, 0)
    await act(async () => { q('notes-insert-time')!.click() })
    await flush()
    assert.ok(Object.values(documentsOf().bodies)[0]?.text.startsWith('[00:28.20] Verse 1'))
  } finally {
    await act(async () => { setActivePreview(null) })
  }
})

test('Insert current time stamps the caret line as one undo step (typing before it stays)', async () => {
  const id = await freshLyrics('salt on the window\nsun on my hands', true)
  const ta = q('notes-editor') as HTMLTextAreaElement
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(ta, 'salt on the window\nsun on my hands!')
    ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await flush()
  await atSec(16.1)
  ;(q('notes-editor') as HTMLTextAreaElement).setSelectionRange(24, 24) // inside "sun on my hands!"
  await act(async () => { q('notes-insert-time')!.click() })
  await flush()
  assert.equal(documentsOf().bodies[id].text, 'salt on the window\n[00:16.10] sun on my hands!')
  assert.equal(store.getState().undoLabel, 'Insert current time')
  assert.equal(doc.activeElement, q('notes-editor'), 'caret back in the editor')
  assert.equal((q('notes-editor') as HTMLTextAreaElement).selectionStart, 24 + 11, 'caret stays before the same character')
  assert.match(current() ?? '', /sun on my hands!/, 'stamped line is current at once')
  await act(async () => { store.undo() })
  await draw(true)
  assert.equal(documentsOf().bodies[id].text, 'salt on the window\nsun on my hands!', 'undo removes only the stamp')
  // Command path: same as the button; a Notes document is left alone.
  await act(async () => { assert.equal(insertCurrentTimeInNotes(true), true) })
  await act(async () => { createNotesDocument('Notes') })
  await draw(true)
  const before = JSON.stringify(documentsOf().bodies)
  await act(async () => { assert.equal(insertCurrentTimeInNotes(true), false) })
  assert.equal(JSON.stringify(documentsOf().bodies), before)
})

test('Sync to arrangement is not clickable yet; command held, no shortcut, no text in descriptor', async () => {
  await freshLyrics(LYRICS, true)
  const sync = q('notes-sync-arrangement') as HTMLButtonElement
  assert.equal(sync.disabled, true)
  assert.match(sync.title, /not built/)
  const def = COMMANDS.find((c) => c.id === 'notes.insertCurrentTime')
  assert.ok(def)
  assert.equal(def!.shortcut, undefined)
  assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
  assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes('"notes.insertCurrentTime"'), false)
  assert.doesNotMatch(`${def!.label} ${def!.description}`, /\$\{/)
  assert.match(readFileSync('src/renderer/src/App.tsx', 'utf8'), /'notes\.insertCurrentTime': \{ run: \(\) => void insertCurrentTimeInNotes\(musicShown\) \}/)
})
