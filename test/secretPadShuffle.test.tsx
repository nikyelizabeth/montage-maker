// Shuffled PIN pad: setting off = fixed; on = all 10 digits, ⌫/✓ fixed, aria names the digit.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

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
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = class {
  observe(): void {}
  disconnect(): void {}
}
;(dom.window as unknown as Record<string, unknown>).api = { security: { get: async () => ({}) } }

const { createRoot } = await import('react-dom/client')
const { SecretPad } = await import('../src/renderer/src/components/SecretPad')
const doc = dom.window.document

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLElement | null = null
async function mount(node: React.ReactElement): Promise<void> {
  host = doc.createElement('div')
  doc.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root!.render(node))
  await act(async () => new Promise((r) => setTimeout(r, 10)))
}
function unmount(): void {
  act(() => root?.unmount())
  host?.remove()
}
after(() => dom.window.close())

function digitKeys(): string[] {
  return [...doc.querySelectorAll('.keypad button')]
    .map((b) => (b as HTMLElement).dataset.key ?? '')
    .filter((k) => k !== 'delete' && k !== 'enter')
}

function layout(): string[] {
  return [...doc.querySelectorAll('.keypad button')].map((b) => (b as HTMLElement).dataset.key ?? '')
}

test('shuffle off: fixed phone order; delete and enter stay at corners', async () => {
  await mount(
    h(SecretPad, {
      mode: 'pin',
      security: { pinLength: 4, autoUnlockPin: false, shuffleKeypad: false },
      submit: async () => ({ ok: false })
    })
  )
  assert.equal(doc.querySelector('.keypad')?.getAttribute('data-shuffled'), null)
  assert.deepEqual(digitKeys(), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'])
  assert.deepEqual(layout(), ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'delete', '0', 'enter'])
  unmount()
})

test('shuffle on: all 10 digits present, ✕/✓ fixed; remount can change order; aria names each digit', async () => {
  const orders: string[][] = []
  for (let n = 0; n < 8; n++) {
    await mount(
      h(SecretPad, {
        mode: 'pin',
        security: { pinLength: 4, autoUnlockPin: false, shuffleKeypad: true },
        submit: async () => ({ ok: false })
      })
    )
    assert.equal(doc.querySelector('.keypad')?.getAttribute('data-shuffled'), 'true')
    const digits = digitKeys()
    assert.equal(digits.length, 10)
    assert.deepEqual([...digits].sort(), ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])
    const keys = layout()
    assert.equal(keys[9], 'delete')
    assert.equal(keys[11], 'enter')
    for (const b of doc.querySelectorAll('.keypad button')) {
      const el = b as HTMLElement
      const k = el.dataset.key!
      if (k === 'delete' || k === 'enter') continue
      assert.equal(el.getAttribute('aria-label'), `Digit ${k}`)
    }
    orders.push(digits)
    unmount()
  }
  assert.ok(
    orders.some((o, i) => i > 0 && o.join('') !== orders[0]!.join('')),
    'at least one remount produced a different digit order'
  )
})
