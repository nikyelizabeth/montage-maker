// DOM tests for the shared timeline elements (TimelineElementsV1 CP4): LoopRange, In/Out flags, MarkerPin, TrimHandle + bubble, HoverLine, OverviewStrip Follow/Zoom.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, Fragment } from 'react'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const { LoopRange, InOutFlag, MarkerPin, TrimHandle, HoverLine, trimBubbleText } = await import('../src/renderer/src/ui/TimelineElements')
const { OverviewStrip } = await import('../src/renderer/src/components/OverviewStrip')
const doc = dom.window.document

const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()) })
const render = (el: React.ReactElement): void => { act(() => root.render(el)) }

test('LoopRange is positioned, labelled, and dims when disabled', () => {
  render(h(LoopRange, { left: 100, width: 200, testId: 'loop' }))
  const el = doc.querySelector('[data-testid=loop]') as HTMLElement
  assert.equal(el.style.left, '100px')
  assert.equal(el.style.width, '200px')
  assert.equal(el.getAttribute('aria-label'), 'Loop on')
  assert.ok(!el.classList.contains('off'))
  render(h(LoopRange, { left: 100, width: 200, enabled: false, testId: 'loop' }))
  assert.ok((doc.querySelector('[data-testid=loop]') as HTMLElement).classList.contains('off'))
})

test('InOutFlag renders In and Out with their own labels', () => {
  render(h(Fragment, null, h(InOutFlag, { kind: 'in', left: 10, testId: 'in' }), h(InOutFlag, { kind: 'out', left: 90, testId: 'out' })))
  assert.equal(doc.querySelector('[data-testid=in]')!.getAttribute('aria-label'), 'In point')
  assert.equal(doc.querySelector('[data-testid=out]')!.getAttribute('aria-label'), 'Out point')
  assert.ok(doc.querySelector('[data-testid=in]')!.classList.contains('in'))
  assert.equal(doc.querySelector('[data-testid=out] .tl-flag-label')!.textContent, 'O')
})

test('MarkerPin selects on click and on Enter/Space, and reflects selected', () => {
  let n = 0
  render(h(MarkerPin, { left: 50, label: 'Drop', selected: true, testId: 'mk', onSelect: () => { n++ } }))
  const el = doc.querySelector('[data-testid=mk]') as HTMLElement
  assert.equal(el.getAttribute('aria-pressed'), 'true')
  assert.equal(el.getAttribute('aria-label'), 'Marker Drop')
  act(() => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  act(() => { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })
  act(() => { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })) })
  act(() => { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })) })
  assert.equal(n, 3)
})

test('trimBubbleText shows the new length and the signed change', () => {
  assert.equal(trimBubbleText(2.5, 3), 'trim ↔ −0:00:00.50')
  assert.equal(trimBubbleText(15, 3), 'trim ↔ +0:00:12.00')
})

test('TrimHandle shows its bubble only while dragging and reports pointer down', () => {
  let down = 0
  render(h(TrimHandle, { side: 'end', left: 300, bubble: trimBubbleText(2.5, 3), testId: 'trim', onTrimStart: () => { down++ } }))
  assert.equal(doc.querySelector('.tl-trim-bubble'), null)
  const el = doc.querySelector('[data-testid=trim]') as HTMLElement
  assert.equal(el.getAttribute('aria-label'), 'Trim clip end')
  act(() => { el.dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true })) })
  assert.equal(down, 1)
  render(h(TrimHandle, { side: 'end', left: 300, dragging: true, bubble: trimBubbleText(2.5, 3), testId: 'trim' }))
  assert.match(doc.querySelector('.tl-trim-bubble')?.textContent ?? '', /trim ↔ −0:00:00\.50/)
})

test('HoverLine renders nothing when left is null', () => {
  render(h(HoverLine, { left: 42, testId: 'hv' }))
  assert.equal((doc.querySelector('[data-testid=hv]') as HTMLElement).style.left, '42px')
  render(h(HoverLine, { left: null, testId: 'hv' }))
  assert.equal(doc.querySelector('[data-testid=hv]'), null)
})

test('OverviewStrip shows Follow and Zoom controls only when wired', () => {
  const base = { blocks: [], rows: 1, total: 100, scrollSec: 0, viewSec: 20, playheadSec: 5, onScrollTo: () => {} }
  render(h(OverviewStrip, base))
  assert.equal(doc.querySelectorAll('button').length, 0)
  const follows: boolean[] = []
  const zooms: string[] = []
  render(h(OverviewStrip, { ...base, follow: false, onFollowChange: (f: boolean) => follows.push(f), onZoom: (d: string) => zooms.push(d) }))
  const btn = (name: string): HTMLElement => Array.from(doc.querySelectorAll('button')).find((b) => b.textContent === name || b.getAttribute('aria-label') === name) as HTMLElement
  act(() => { btn('Follow').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  act(() => { btn('Zoom in').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  act(() => { btn('Zoom out').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  assert.deepEqual(follows, [true])
  assert.deepEqual(zooms, ['in', 'out'])
  assert.equal(btn('Follow').getAttribute('aria-pressed'), 'false')
})
