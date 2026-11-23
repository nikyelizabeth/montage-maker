// NOTES-suite-docs (SuiteUI-documents): Documents writing chrome — stats / page width / metadata helpers, writing mode hides
// list + create + rename + inspector (Esc leaves), inspector collapses and reopens, page width is remembered, commands held.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act } from 'react'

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

const chrome = await import('../src/renderer/src/components/documents/documentChrome')
const store = await import('../src/renderer/src/store/project')
const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
const edits = await import('../src/renderer/src/store/documentsEdits')
const { DocumentsWorkspace } = await import('../src/renderer/src/components/documents/DocumentsWorkspace')
const cmds = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')
const { createElement: h } = await import('react')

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
const click = async (el: HTMLElement | null): Promise<void> => {
  assert.ok(el)
  await act(async () => { el.click() })
}

test('stats: words, characters, lines, reading time; empty text is zero', () => {
  assert.deepEqual(chrome.documentStats(''), { words: 0, characters: 0, lines: 0, readSeconds: 0 })
  const st = chrome.documentStats("City lights in magenta haze\nWe don't stop")
  assert.equal(st.words, 8)
  assert.equal(st.lines, 2)
  assert.equal(st.characters, 41)
  assert.equal(st.readSeconds, 2)
  assert.equal(chrome.formatReadTime(42), '0:42')
  assert.equal(chrome.formatReadTime(125), '2:05')
  assert.equal(chrome.statsLine({ words: 1, characters: 1, lines: 1, readSeconds: 1 }), '1 word · 1 character · 0:01 read')
})

test('page width: ids, max widths, metadata line, stored preference with bad values ignored', () => {
  assert.deepEqual(chrome.PAGE_WIDTHS.map((w) => w.id), ['narrow', 'medium', 'wide', 'full'])
  assert.equal(chrome.pageWidthMax('full'), null)
  assert.ok((chrome.pageWidthMax('narrow') ?? 0) < (chrome.pageWidthMax('wide') ?? 0))
  assert.equal(chrome.metadataLine('Markdown', 'medium'), 'Document · Markdown · Page width medium')
  assert.equal(chrome.metadataLine('Script', 'wide', ['3 scenes']), 'Document · Script · 3 scenes · Page width wide')
  const mem = new Map<string, string>()
  const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
  assert.equal(chrome.loadPageWidth(s), 'medium')
  chrome.savePageWidth('wide', s)
  assert.equal(chrome.loadPageWidth(s), 'wide')
  mem.set('mm.documents.pageWidth', 'giant')
  assert.equal(chrome.loadPageWidth(s), 'medium')
  assert.equal(chrome.loadPageWidth({ getItem: () => { throw new Error('denied') } }), 'medium')
})

test('workspace: writing mode hides list/create/rename/inspector, Esc leaves; inspector collapses; page width applied', async () => {
  act(() => store.load(store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 }) as never, null, false, null as never))
  await act(async () => { root.render(h(DocumentsWorkspace, {})) })
  // Empty: no writing chrome (nothing to write in).
  assert.equal(q('documents-writing-mode'), null)
  let id: string | null = null
  await act(async () => { id = edits.newTextDocument('markdown') })
  assert.ok(id)
  await click(q(`documents-tree-${id}`))
  await flush()
  assert.match(q('documents-meta')?.textContent ?? '', /Document · Markdown · Page width medium/)
  assert.ok(q('documents-stats'))
  const inspector = q('documents-inspector')!
  assert.equal(inspector.hidden, false)
  assert.ok(q('documents-tools'), 'tools stay inside the inspector')

  // Collapse → reopen from the bar.
  await click(q('documents-inspector-collapse'))
  assert.equal(q('documents-inspector')!.hidden, true)
  await click(q('documents-inspector-open'))
  assert.equal(q('documents-inspector')!.hidden, false)

  // Writing mode.
  await click(q('documents-writing-mode'))
  assert.equal(q('documents-writing-mode')!.getAttribute('aria-pressed'), 'true')
  assert.equal(q('documents-workspace')!.dataset.writing, 'true')
  assert.equal(q('documents-tree')!.hidden, true)
  assert.equal(q('documents-inspector')!.hidden, true)
  assert.equal(q('documents-new-txt'), null)
  assert.equal(q('documents-find'), null, 'find row hidden in writing mode while unused')
  assert.ok(q('documents-editor'))
  await act(async () => { doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  assert.equal(q('documents-workspace')!.dataset.writing, undefined)
  assert.equal(q('documents-tree')!.hidden, false)

  // Page width.
  await click(q('documents-width-narrow'))
  assert.equal(q('documents-page')!.dataset.pageWidth, 'narrow')
  assert.equal(q('documents-page')!.style.maxWidth, `${chrome.pageWidthMax('narrow')}px`)
  assert.equal(chrome.loadPageWidth(), 'narrow')

  // Commands: registered while mounted; inspector toggle leaves writing mode.
  await act(async () => { void cmds.getBinding('documents.writingMode')!.run() })
  assert.equal(q('documents-workspace')!.dataset.writing, 'true')
  await act(async () => { void cmds.getBinding('documents.toggleInspector')!.run() })
  assert.equal(q('documents-workspace')!.dataset.writing, undefined)
  assert.equal(q('documents-inspector')!.hidden, true)
  // A Ctrl K pane toggle reopens the collapsed inspector.
  await act(async () => { window.dispatchEvent(new CustomEvent('mm-documents-timing', { detail: 'toggleOutline' })) })
  assert.equal(q('documents-inspector')!.hidden, false)
})

test('commands: writing mode + inspector are held, no template holes or document text in descriptors', () => {
  for (const id of ['documents.writingMode', 'documents.toggleInspector']) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.match(hiddenReasonFor(c!) ?? '', /until reviewed/, `${id} stays held`)
    assert.doesNotMatch(`${c!.label} ${c!.description ?? ''}`, /\$\{|\{\{/)
  }
})
