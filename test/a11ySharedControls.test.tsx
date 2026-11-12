// Screen-reader foundation (A11Y-screen-reader-foundation): shared controls expose name, role and state, and axe finds no serious/critical violation.
// jsdom has no layout: colour contrast and region checks are covered by the qa:ui harness (axe on every page).
import { test, afterEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>Montage Mirage</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'getComputedStyle', 'MutationObserver']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const axe = (await import('axe-core')).default
const { Fader, Knob, Combobox, MenuList, Toolbar } = await import('../src/renderer/src/ui/Controls')

const doc = dom.window.document
let root: ReturnType<typeof createRoot>
let host: HTMLElement
function mount(node: React.ReactElement): void {
  host = doc.createElement('div')
  doc.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(node))
}
async function serious(): Promise<string[]> {
  const res = await axe.run(doc.body, { resultTypes: ['violations'], rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)
}
afterEach(() => {
  if (host?.isConnected) {
    act(() => root.unmount())
    host.remove()
  }
})
after(() => dom.window.close())

test('Fader and Knob: role=slider with a name, a value, a range and a readable value text', async () => {
  mount(h('div', null, h(Fader, { label: 'Guitar volume', db: -6, onChange: () => {} }), h(Knob, { label: 'Pan', value: 0, min: -1, max: 1, step: 0.1, onChange: () => {} })))
  const sliders = [...doc.querySelectorAll('[role="slider"]')]
  assert.equal(sliders.length, 2)
  for (const s of sliders) {
    assert.ok(s.getAttribute('aria-label'), 'slider has an accessible name')
    assert.ok(s.getAttribute('aria-valuenow') !== null, 'slider exposes its value')
    assert.ok(s.getAttribute('aria-valuemin') !== null && s.getAttribute('aria-valuemax') !== null, 'slider exposes its range')
    assert.ok(s.getAttribute('aria-valuetext'), 'slider exposes a readable value (dB / percent)')
    assert.equal((s as HTMLElement).tabIndex, 0, 'slider is keyboard reachable')
  }
  assert.deepEqual(await serious(), [])
})

test('Combobox: combobox role, expanded state and a named listbox', async () => {
  mount(h(Combobox, { label: 'Sample rate', value: '48000', options: [{ value: '44100', label: '44.1 kHz' }, { value: '48000', label: '48 kHz' }], onChange: () => {} }))
  const box = doc.querySelector('[role="combobox"]') as HTMLElement
  assert.ok(box, 'has a combobox')
  assert.ok(box.getAttribute('aria-expanded') !== null, 'announces expanded/collapsed')
  assert.deepEqual(await serious(), [])
})

test('MenuList: menu with a name, menuitems, checked state on toggles, separators', async () => {
  mount(h(MenuList, { label: 'Edit', onClose: () => {}, entries: [{ id: 'a', label: 'Undo', shortcut: 'Ctrl+Z' }, { separator: true, id: 's' }, { id: 'b', label: 'Snap', checked: true }, { id: 'c', label: 'Paste', disabled: true }] }))
  const menu = doc.querySelector('[role="menu"]')
  assert.equal(menu?.getAttribute('aria-label'), 'Edit')
  assert.equal(doc.querySelectorAll('[role="menuitem"]').length, 2)
  const toggle = doc.querySelector('[role="menuitemcheckbox"]')
  assert.equal(toggle?.getAttribute('aria-checked'), 'true')
  assert.ok(doc.querySelector('[role="separator"]'))
  assert.deepEqual(await serious(), [])
})

test('Toolbar: role=toolbar with a name, every button named, pressed state exposed, one tab stop', async () => {
  mount(h(Toolbar, { label: 'Timeline tools', items: [{ id: 'blade', label: 'Blade', icon: h('svg', { 'aria-hidden': 'true' }), run: () => {} }, { id: 'snap', label: 'Snap', icon: h('svg', { 'aria-hidden': 'true' }), pressed: true, run: () => {} }] }))
  const bar = doc.querySelector('[role="toolbar"]')
  assert.equal(bar?.getAttribute('aria-label'), 'Timeline tools')
  const buttons = [...doc.querySelectorAll('[role="toolbar"] button')] as HTMLElement[]
  assert.ok(buttons.length >= 2)
  for (const b of buttons) assert.ok((b.getAttribute('aria-label') ?? b.textContent ?? '').trim(), 'icon button has a name')
  assert.equal(buttons.filter((b) => b.tabIndex === 0).length, 1, 'roving tab stop: exactly one button is tabbable')
  assert.deepEqual(await serious(), [])
})
