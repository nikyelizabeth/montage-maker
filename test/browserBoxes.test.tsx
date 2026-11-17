// 3451yi1b1a (FIX-browser-boxes-review3): the toolbar button of the open box is pressed (aria-pressed + the shared pressed look),
// the others are not; the Settings homepage group uses one button style (Save + one "Use…" menu holding all three presets).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const calls: { a: string; p?: Record<string, unknown> }[] = []
const { blankBrowserSnapshot, DEFAULT_HOMEPAGE } = await import('../src/shared/browser')
const snap = blankBrowserSnapshot()
snap.state.tabs[0] = { ...snap.state.tabs[0], url: 'https://example.org/', title: 'Example' }
;(dom.window as unknown as Record<string, unknown>).api = {
  library: { onChanged: () => () => {}, onImportProgress: () => () => {}, snapshot: async () => null },
  jobs: { list: async () => [], onChanged: () => () => {} },
  browser: {
    get: async () => snap,
    onState: () => () => {},
    onMenu: () => () => {},
    bounds: async () => {},
    do: async (a: string, p?: Record<string, unknown>) => (calls.push({ a, p }), { ok: true, entries: [], items: [] })
  }
}

const { createRoot } = await import('react-dom/client')
const { BrowserView, requestBrowserPanel } = await import('../src/renderer/src/components/BrowserView')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

const btn = (sel: string): HTMLButtonElement => {
  const el = doc.querySelector(sel) as HTMLButtonElement | null
  assert.ok(el, sel)
  return el
}
const BOX_BUTTONS = {
  media: '[data-testid="browser-media"]',
  downloads: '[data-testid="browser-downloads-btn"]',
  captures: '[data-testid="browser-captures-btn"]',
  bookmarks: '[data-testid="browser-bookmarks"]',
  history: '[data-testid="browser-history-btn"]',
  settings: '[aria-label="More Browser actions"]'
} as const
function pressedOnly(open: keyof typeof BOX_BUTTONS | null): void {
  for (const [box, sel] of Object.entries(BOX_BUTTONS)) {
    assert.equal(btn(sel).getAttribute('aria-pressed'), String(box === open), `${box} button pressed=${box === open} while ${open ?? 'no box'} is open`)
  }
}

test('the toolbar button of the open box is pressed, the others are not; clicking it again closes the box', async () => {
  await act(async () => root.render(h(BrowserView)))
  await act(async () => new Promise((r) => setTimeout(r, 10)))
  pressedOnly(null)
  assert.ok(btn(BOX_BUTTONS.bookmarks).closest('.ui-toolbar.has-pressed-look'), 'the box toolbar opts into the shared pressed look')
  for (const box of ['media', 'downloads', 'captures', 'bookmarks', 'history'] as const) {
    await act(async () => btn(BOX_BUTTONS[box]).click())
    pressedOnly(box)
    assert.match(btn(BOX_BUTTONS[box]).title, /Click again to close/)
  }
  await act(async () => btn(BOX_BUTTONS.history).click())
  pressedOnly(null)
  await act(async () => requestBrowserPanel('settings'))
  pressedOnly('settings')
})

test('Settings homepage: Save + one "Use…" menu (same button style); every preset still works', async () => {
  const group = doc.querySelector('[data-testid="browser-homepage-actions"]')
  assert.ok(group)
  const buttons = [...group.querySelectorAll('button')]
  assert.deepEqual(buttons.map((b) => b.textContent), ['Save', 'Use…'])
  assert.ok(buttons.every((b) => b.classList.contains('ui-btn-secondary')), 'one bordered style for the group')
  assert.ok(doc.querySelector('[aria-label="Browser settings"] h4')?.textContent === 'Homepage', 'the first card has a heading')
  const pick = async (label: string): Promise<void> => {
    await act(async () => btn('[aria-label="Use a preset homepage"]').click())
    const item = [...doc.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent?.includes(label)) as HTMLElement | undefined
    assert.ok(item, label)
    await act(async () => item.click())
  }
  calls.length = 0
  await pick('Use current page')
  await pick('Use Google')
  await pick('Use blank page')
  assert.deepEqual(
    calls.filter((c) => c.a !== 'captureStill').map((c) => [c.a, c.p]),
    [
      ['useCurrent', { id: 1 }],
      ['prefs', { prefs: { homepage: DEFAULT_HOMEPAGE } }],
      ['prefs', { prefs: { homepageBlank: true } }]
    ]
  )
  const del = [...doc.querySelectorAll('[aria-label="Browser settings"] button')].find((b) => b.textContent === 'Delete all bookmarks')
  assert.ok(del?.classList.contains('ui-btn-danger'), 'Delete all bookmarks uses danger styling')
})
