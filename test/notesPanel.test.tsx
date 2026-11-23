// NOTES-panel: Notes panel shell. Notes/Lyrics are project text documents (one undo step to create, coalesced typing, autosave
// through project history), marked protected in protected projects; Esc closes; undock box stays inside the window; All notes is
// not clickable yet; the three commands are held (not exposed to automation) and never carry note text.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage']) {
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
const { NotesPanel } = await import('../src/renderer/src/components/notes/NotesPanel')
const { documentsOf } = await import('../src/renderer/src/store/documentsEdits')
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
  for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}
const q = (id: string): HTMLElement | null => doc.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const draw = async (): Promise<void> => {
  await act(async () => { root.render(h(NotesPanel, {})) })
  await flush()
}
const fresh = async (protection: unknown = null): Promise<void> => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  await act(async () => {
    store.load(p as never, null, false, protection as never)
    np.setNotesDock('docked')
    np.resetNotesDocument()
    np.setNotesTab('document')
    np.openNotesPanel()
  })
  await draw()
}
const type = async (el: HTMLTextAreaElement, text: string): Promise<void> => {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(el, text)
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await flush()
}

test('pure helpers: names, lyrics tag, shown document, prefs, float box inside the window', () => {
  assert.equal(np.nextDocumentName('Notes', []), 'Notes')
  assert.equal(np.nextDocumentName('Notes', [{ name: 'Notes' }, { name: 'notes 2' }]), 'Notes 3')
  assert.equal(np.isLyricsDocument({ name: 'Coast — Lyrics' }), true)
  assert.equal(np.isLyricsDocument({ name: 'Notes' }), false)
  assert.equal(np.shownDocumentId('gone', [{ id: 'a' }]), 'a')
  assert.equal(np.shownDocumentId('b', [{ id: 'a' }, { id: 'b' }]), 'b')
  assert.equal(np.shownDocumentId(null, []), null)
  assert.deepEqual(np.parseNotesPrefs({ dock: 'undocked', float: { x: 1, y: 2, w: 300, h: 400 } }), { dock: 'undocked', float: { x: 1, y: 2, w: 300, h: 400 } })
  assert.deepEqual(np.parseNotesPrefs({ dock: 'weird', float: { x: 'no' } }), { dock: 'docked' })
  assert.deepEqual(np.parseNotesPrefs(null), { dock: 'docked' })
  const r = np.fitNotesFloat({ x: 5000, y: -40, w: 380, h: 2000 }, 1366, 728)
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1366 && r.y + r.h <= 728, 'undocked box stays inside the window')
  const d = np.fitNotesFloat(undefined, 1366, 728)
  assert.ok(d.x + d.w <= 1366 && d.y + d.h <= 728)
  const docs = [
    { id: 't', kind: 'text-document', name: 'Notes' },
    { id: 's', kind: 'script-document', name: 'Script' },
    { id: 'm', kind: 'mind-map', name: 'Map' }
  ] as never[]
  assert.deepEqual(np.notesDocuments(docs, { t: { format: 'txt' }, s: { format: 'script' } }).map((x) => (x as { id: string }).id), ['t'])
})

test('empty project: + Notes creates a project text document (one undo step), typing autosaves via history, undo works', async () => {
  await fresh()
  assert.ok(q('notes-empty'), 'empty state')
  assert.equal(q('notes-panel')?.getAttribute('data-mode'), 'docked')
  await act(async () => { q('notes-new-notes')!.click() })
  await draw()
  const block = documentsOf()
  assert.equal(block.set.documents.length, 1)
  const rec = block.set.documents[0]
  assert.equal(rec.name, 'Notes')
  assert.equal(rec.kind, 'text-document')
  assert.equal(rec.protected, undefined, 'unprotected project: plain record')
  assert.ok(store.getState().project.requires?.includes('documents-workspace'), 'stamped so older builds do not drop it')
  assert.equal(store.getState().dirty, true, 'autosave picks it up (dirty project)')
  const ta = q('notes-editor') as HTMLTextAreaElement
  assert.ok(ta, 'editor shown')
  await type(ta, 'try strings at bar 17')
  await type(q('notes-editor') as HTMLTextAreaElement, 'try strings at bar 17, louder')
  assert.equal(documentsOf().bodies[rec.id].text, 'try strings at bar 17, louder')
  await act(async () => { store.undo() })
  await draw()
  assert.equal(documentsOf().bodies[rec.id]?.text ?? '', '', 'typing is one coalesced undo step')
  await act(async () => { store.undo() })
  await draw()
  assert.equal(documentsOf().set.documents.length, 0, 'create is its own undo step')
  assert.equal(store.getState().project.documents, undefined, 'block removed again: legacy shape on disk')
})

test('+ Lyrics names the document Lyrics and tags it; Project docs lists and switches documents', async () => {
  await fresh()
  await act(async () => { q('notes-new-notes')!.click() })
  await act(async () => { q('notes-new-lyrics')!.click() })
  await draw()
  assert.equal(q('notes-doc-name')?.textContent, 'Lyrics')
  assert.match(q('notes-panel')!.textContent ?? '', /Lyrics/)
  await act(async () => { q('notes-tab-docs')!.click() })
  await draw()
  const rows = doc.querySelectorAll('[data-testid^="notes-doc-doc-"]')
  assert.equal(rows.length, 2)
  await act(async () => { (rows[0] as HTMLElement).click() })
  await draw()
  assert.equal(q('notes-doc-name')?.textContent, 'Notes')
})

test('protected project: new notes documents are marked protected (sealed with the project)', async () => {
  await fresh({ id: 'dom-1' })
  await act(async () => { q('notes-new-notes')!.click() })
  await draw()
  assert.equal(documentsOf().set.documents[0].protected, true)
})

test('All notes tab is clickable (NOTES-all-view); Esc closes; undock and dock', async () => {
  await fresh()
  const all = q('notes-tab-all') as HTMLButtonElement
  assert.equal(all.disabled, false)
  await act(async () => { all.click() })
  await draw()
  assert.ok(q('notes-all-empty'), 'All notes shows its empty state in a project without notes')
  await act(async () => { (q('notes-tab-document') as HTMLButtonElement).click() })
  await draw()
  await act(async () => { q('notes-undock')!.click() })
  await draw()
  assert.equal(q('notes-panel')?.getAttribute('data-mode'), 'undocked')
  await act(async () => { q('notes-dock')!.click() })
  await draw()
  assert.equal(q('notes-panel')?.getAttribute('data-mode'), 'docked')
  await act(async () => { q('notes-panel')!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  assert.equal(np.getNotesPanel().open, false)
  assert.equal(localStorage.getItem('mm.notesPanel.v1')?.includes('Notes'), false, 'layout prefs never hold text')
})

test('commands: held from automation, no shortcut, no note text in descriptors', () => {
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ['notes.togglePanel', 'notes.newNotes', 'notes.newLyrics']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut, undefined)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(exposed.includes(`"${id}"`), false)
    assert.doesNotMatch(`${def!.label} ${def!.description}`, /\$\{/)
  }
})

test('FIX-NOTES-panel-review #5/#6: docked Notes gets its own app-grid column (studio narrows), none when closed or undocked', async () => {
  // The studio area as App draws it: .app grid with header, studio content and the Notes panel.
  const Shell = (): React.JSX.Element => {
    const s = np.useNotesPanel()
    return h(
      'div',
      { className: 'app', 'data-testid': 'app', 'data-notes-docked': np.notesDockAttr(s, true, false) },
      h('header', { className: 'header' }),
      h('div', { className: 'advanced', 'data-testid': 'studio-main' }),
      s.open ? h(NotesPanel, {}) : null
    )
  }
  await fresh()
  await act(async () => { root.render(h(Shell)) })
  await flush()
  const app = (): HTMLElement => q('app')!
  assert.equal(app().getAttribute('data-notes-docked'), 'docked', 'docked: studio gives the panel a column')
  assert.ok(q('notes-panel')!.classList.contains('notes-panel-docked'))
  await act(async () => { q('notes-undock')!.click() })
  await flush()
  assert.equal(app().hasAttribute('data-notes-docked'), false, 'undocked: full-width studio')
  await act(async () => { q('notes-dock')!.click() })
  await flush()
  assert.equal(app().getAttribute('data-notes-docked'), 'docked')
  await act(async () => { q('notes-close')!.click() })
  await flush()
  assert.equal(app().hasAttribute('data-notes-docked'), false, 'closed: full-width studio')
  assert.equal(q('studio-main') !== null, true)
  // Not drawn (locked project / other page) or beside AI.
  assert.equal(np.notesDockAttr({ open: true, dock: 'docked' }, false, false), undefined)
  assert.equal(np.notesDockAttr({ open: true, dock: 'docked' }, true, true), 'beside-assistant')
  // The grid rules: studio column shrinks by the panel width, panel in column 2 of the content row (below the studio bar,
  // above the status strip), header and status strip span the full width; beside AI a third column keeps the AI room.
  const css = readFileSync('src/renderer/src/styles.css', 'utf8').replace(/\r\n/g, '\n')
  assert.match(css, /\.app\[data-notes-docked\] \{\n {2}grid-template-columns: minmax\(0, 1fr\) var\(--notes-w\);/)
  assert.match(css, /\.app\[data-notes-docked='beside-assistant'\] \{\n {2}grid-template-columns: minmax\(0, 1fr\) var\(--notes-w\) var\(--notes-ai-w\);/)
  assert.match(css, /\.app\[data-notes-docked\] > \.header,\n\.app\[data-notes-docked\] > \.status-strip \{\n {2}grid-column: 1 \/ -1;/)
  assert.match(css, /\.notes-panel\.notes-panel-docked \{[^}]*position: relative;[^}]*grid-row: 2;[^}]*grid-column: 2;/)
  // App sets the attribute with the same condition it uses to draw the panel.
  const appSrc = readFileSync('src/renderer/src/App.tsx', 'utf8')
  assert.match(appSrc, /data-notes-docked=\{notesDockAttr\(notesPanel, unlocked && view === 'montage' && !projectLock, showAssistant && !!assistantStatus\)\}/)
  assert.match(appSrc, /notesPanel\.open && unlocked && view === 'montage' && !projectLock && <NotesPanel/)
  await draw()
})

test('FIX-NOTES-panel-review #17: docked width scales on wide windows (clamp 380–520 px), same rule in CSS', () => {
  assert.equal(np.notesPanelWidth(1366), 380)
  assert.equal(np.notesPanelWidth(1920), 380)
  assert.equal(np.notesPanelWidth(4500), 450)
  assert.equal(np.notesPanelWidth(5120), 512)
  assert.equal(np.notesPanelWidth(7680), 520)
  assert.equal(np.notesPanelWidth(300), 300, 'never wider than the window')
  const css = readFileSync('src/renderer/src/styles.css', 'utf8')
  assert.ok(css.includes(`--notes-w: min(clamp(${np.NOTES_DOCK_MIN}px, 10vw, ${np.NOTES_DOCK_MAX}px), 100vw);`))
})

test('FIX-NOTES-panel-review #2/#4: Tools › Notes in the menu row (checked while open) and Primary tier', async () => {
  const { MENU_MODEL } = await import('../src/shared/menuModel')
  const tools = MENU_MODEL.find((m) => m.id === 'tools')!
  assert.ok(tools.items.some((n) => 'command' in n && n.command === 'notes.togglePanel'), 'Tools › Notes')
  const elsewhere = MENU_MODEL.filter((m) => m.id !== 'tools').some((m) => JSON.stringify(m.items).includes('"notes.togglePanel"'))
  assert.equal(elsewhere, false, 'one menu entry')
  const { resolveMenu } = await import('../src/renderer/src/store/menuItems')
  const { registerCommand } = await import('../src/renderer/src/store/commands')
  // Same binding App.tsx registers for notes.togglePanel.
  const off = registerCommand('notes.togglePanel', { run: () => np.toggleNotesPanel(), checked: () => np.getNotesPanel().open })
  try {
    const ctx = { workspace: 'montage', studio: 'video', unlocked: true, capabilities: {} } as never
    await act(async () => { np.openNotesPanel() })
    const row = (): { checked?: boolean } | undefined => resolveMenu(tools.items, { ctx }).find((i) => i.label === 'Notes')
    assert.ok(row(), 'Notes row resolves in the Tools menu')
    assert.equal(row()!.checked, true, 'checked while the panel is open')
    await act(async () => { np.closeNotesPanel() })
    assert.equal(row()!.checked, false)
  } finally {
    off()
  }
  const org = readFileSync('src/shared/commandOrganisation.ts', 'utf8')
  assert.match(org, /'notes\.togglePanel': 'primary'/)
})
