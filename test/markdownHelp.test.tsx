// FIX-REACH-11: single page heading + nested Markdown lists in the offline Help viewer.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import {
  helpPageSection,
  normalizeHelpMarkdown,
  stripLeadingH1
} from '../src/renderer/src/help/MarkdownHelp'
import type { OfflineHelpPage } from '../src/shared/offlineHelp'
import { offlineHelpPageByPath } from '../src/shared/offlineHelp'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
})
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const { MarkdownHelpBody } = await import('../src/renderer/src/help/MarkdownHelp')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

function page(partial: Partial<OfflineHelpPage> & Pick<OfflineHelpPage, 'body' | 'title'>): OfflineHelpPage {
  return {
    id: partial.id ?? 'test-page',
    path: partial.path ?? 'settings/in-app-help.md',
    title: partial.title,
    summary: partial.summary ?? 'summary',
    keywords: partial.keywords ?? [],
    body: partial.body
  }
}

test('stripLeadingH1 removes the first H1 even when the body uses CRLF', () => {
  const raw = '# In-app Help\r\n\r\nBody line.\r\n'
  assert.equal(normalizeHelpMarkdown(raw).startsWith('# In-app Help\n'), true)
  const stripped = stripLeadingH1(raw)
  assert.equal(stripped.startsWith('#'), false)
  assert.match(stripped, /^Body line/)
  assert.equal(helpPageSection('settings/in-app-help.md'), 'Settings')
})

test('rendered offline page shows the title heading once (no duplicate H1)', () => {
  const inApp = offlineHelpPageByPath('settings/in-app-help.md')
  assert.ok(inApp, 'catalog must include in-app-help.md')
  // Force CRLF like the generated catalog so the old strip bug would resurface.
  const crlfPage = page({
    ...inApp!,
    body: inApp!.body.includes('\r\n') ? inApp!.body : inApp!.body.replace(/\n/g, '\r\n')
  })
  act(() => root.render(h(MarkdownHelpBody, { page: crlfPage, onOpenPath: () => undefined })))
  const article = doc.querySelector('[data-testid="help-offline-page"]')
  assert.ok(article)
  const headings = [...article!.querySelectorAll('h3, h4, h5')].map((el) => (el.textContent || '').trim())
  const titleHits = headings.filter((t) => /^in-app help$/i.test(t))
  assert.equal(titleHits.length, 1, `expected one "In-app Help" heading, got ${JSON.stringify(headings)}`)
  const meta = doc.querySelector('[data-testid="help-offline-meta"]')?.textContent || ''
  assert.match(meta, /Offline reference/)
  assert.doesNotMatch(meta, /\.md/)
  assert.doesNotMatch(meta, /settings\//i)
  assert.match(meta, /Settings/)
})

test('nested indented Markdown lists render as nested <ul>/<li>, not literal "- " run-on text', () => {
  const md = `# Nested sample

## Open Help

- Outer item. Tabs:
  - **For this screen** — short tasks.
  - **Guides** — searchable articles.
  - **Shortcuts** — keys for this screen.
- Another outer item.
`
  act(() =>
    root.render(
      h(MarkdownHelpBody, {
        page: page({ title: 'Nested sample', body: md, path: 'settings/nested.md' }),
        onOpenPath: () => undefined
      })
    )
  )
  const article = doc.querySelector('[data-testid="help-offline-page"]')
  assert.ok(article)
  const nested = article!.querySelector('ul ul')
  assert.ok(nested, 'expected a nested ul inside the outer list')
  const nestedTexts = [...nested!.querySelectorAll(':scope > li')].map((li) => (li.textContent || '').trim())
  assert.equal(nestedTexts.length, 3)
  assert.match(nestedTexts[0], /For this screen/)
  assert.match(nestedTexts[1], /Guides/)
  assert.match(nestedTexts[2], /Shortcuts/)
  // No paragraph that still shows the raw "- For this screen" run-on form.
  const paras = [...article!.querySelectorAll('p')].map((p) => p.textContent || '')
  assert.ok(
    paras.every((t) => !/-\s+For this screen/.test(t)),
    `literal dash list leaked into paragraphs: ${JSON.stringify(paras)}`
  )
})
