// FIX-EXPRb-review: the Expressions row's text field follows the stored expression when it changes outside the field (Undo/Redo,
// Ctrl K), and a blur after Undo does not re-commit the undone text.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0)
g.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
const RO = class { observe(): void {} disconnect(): void {} }
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })

const { createRoot } = await import('react-dom/client')
const { ExpressionsSection } = await import('../src/renderer/src/components/expressions/ExpressionsSection')
const { applyMusicCommand, emptyMusicSection } = await import('../src/shared/music/model')
const { readExprBindings } = await import('../src/shared/expressions/wiring')
type Section = import('../src/shared/music/model').MusicSection

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })

// a tiny project: the current section plus an undo stack, every run is one step
let section: Section = emptyMusicSection()
const undoStack: Section[] = []
const labels: string[] = []
const render = (): void => act(() => root.render(h(ExpressionsSection, { section, run })))
function run(c: unknown): void {
  const r = applyMusicCommand(section, c as never)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (!r.ok) return
  undoStack.push(section); labels.push((c as { label?: string }).label ?? '')
  section = r.section
  render()
}
const undo = (): void => { section = undoStack.pop()!; labels.pop(); render() }

const field = (): HTMLInputElement => doc.querySelector('[data-testid="expr-row"] input') as HTMLInputElement
const type = (text: string): void => act(() => {
  const input = field()
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
})
const enter = (): void => act(() => { field().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
const blur = (): void => act(() => { field().dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true })) })

test('after Undo the field shows the stored expression and a blur does not re-commit the undone text', () => {
  run({ op: 'setExprBindings', bindings: [{ id: 'e1', target: 'output.opacity', source: 'value', enabled: true }], label: 'Add expression' })
  assert.equal(field().value, 'value')

  type('value * 0.5')
  enter()
  assert.equal(readExprBindings(section)[0]!.source, 'value * 0.5', 'Enter commits')
  assert.equal(labels.at(-1), 'Edit expression')
  assert.equal(field().value, 'value * 0.5')

  const steps = undoStack.length
  undo()
  assert.equal(readExprBindings(section)[0]!.source, 'value', 'undo restored the project')
  assert.equal(field().value, 'value', 'field follows the undone source')

  blur()
  assert.equal(undoStack.length, steps - 1, 'blur after undo adds no step')
  assert.equal(readExprBindings(section)[0]!.source, 'value', 'undone text is not re-committed')
})

test('the error line sits inside the row next to the On / Remove controls (layout hooks for the grid)', () => {
  type('value +')
  const row = doc.querySelector('[data-testid="expr-row"]')!
  const kids = [...row.children].map((c) => c.className)
  assert.ok(kids.some((c) => c.includes('ui-textfield')), 'text field is a direct row child')
  assert.ok(kids.some((c) => c.includes('ui-field')), 'switch is a direct row child')
  assert.ok(kids.some((c) => c.includes('ui-btn')), 'remove button is a direct row child')
  assert.ok(row.querySelector('.ui-textfield > .ui-hint.ui-tone-error'), 'error line is shown under the input')
})
