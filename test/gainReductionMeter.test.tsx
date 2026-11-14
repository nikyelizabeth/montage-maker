// MX5a cp3: the strip's gain-reduction meter (LevelMeter kind="gr"): 0 dB with no compressor, a bar that grows with the reduction.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/' })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const { LevelMeter } = await import('../src/renderer/src/components/music/Strip')

const host = document.createElement('div')
document.body.appendChild(host)
const root = createRoot(host)
after(() => { root.unmount(); dom.window.close() })

const render = async (db: number): Promise<Element> => {
  await act(async () => { root.render(h(LevelMeter, { kind: 'gr', db, label: 'Bass', vertical: true })) })
  return host.querySelector('.mu-meter.k-gr')!
}

test('MX5a: no compressor shows 0 dB and an empty bar', async () => {
  const m = await render(0)
  assert.equal(m.getAttribute('role'), 'meter')
  assert.equal(m.getAttribute('aria-label'), 'Bass gain reduction')
  assert.equal(m.getAttribute('aria-valuetext'), '0.0 dB')
  assert.equal((m.querySelector('.mu-meter-bar') as HTMLElement).style.height, '0%')
})

test('MX5a: 6 dB of reduction fills a quarter of the 24 dB scale; 40 dB is clamped to full', async () => {
  let m = await render(-6)
  assert.equal(m.getAttribute('aria-valuetext'), '-6.0 dB')
  assert.equal((m.querySelector('.mu-meter-bar') as HTMLElement).style.height, '25%')
  m = await render(-40)
  assert.equal((m.querySelector('.mu-meter-bar') as HTMLElement).style.height, '100%')
  assert.equal(m.getAttribute('aria-valuenow'), '-24')
})
