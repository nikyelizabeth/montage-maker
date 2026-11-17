// R14-loop-browser cp1: loop browser tags + audition in jsdom (no app shell mount yet).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'
import type { LoopEntry } from '../src/shared/music/loopBrowser'
import { LOOP_BROWSER_ASSET_MIME, decodeLoopBrowserDrag } from '../src/shared/music/loopBrowser'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
})
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'DataTransfer']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const { LoopBrowser } = await import('../src/renderer/src/components/music/loopBrowser')

const loops: LoopEntry[] = [
  { id: 'kick1', title: 'Punch Kick', src: 'C:\\a\\kick.wav', tags: ['kick', 'drums'], bpm: 120, durationSec: 1.2 },
  { id: 'pad1', title: 'Warm Pad', src: 'C:\\a\\pad.wav', tags: ['pad'] }
]

const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => {
  act(() => root.unmount())
  dom.window.close()
})

const q = (id: string): Element | null => host.querySelector(`[data-testid="${id}"]`)

test('loop browser UI: tag filter + pick shows audition Play/Stop', async () => {
  let toggles: Array<{ id: string; playing: boolean }> = []
  act(() =>
    root.render(
      h(LoopBrowser, {
        loops,
        audition: {
          toggle: (loop, playing) => {
            toggles.push({ id: loop.id, playing })
          },
          stop: () => undefined
        }
      })
    )
  )
  assert.ok(q('loop-browser'))
  assert.ok(q('loop-browser-row-kick1'))
  assert.ok(q('loop-browser-tag-chip-kick1-kick'))

  const tagSelect = q('loop-browser-tag') as HTMLSelectElement
  await act(async () => {
    tagSelect.value = 'pad'
    tagSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  assert.equal(q('loop-browser-row-kick1'), null)
  assert.ok(q('loop-browser-row-pad1'))

  await act(async () => {
    tagSelect.value = ''
    tagSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  assert.ok(q('loop-browser-row-kick1'))

  await act(async () => {
    ;(q('loop-browser-pick-kick1') as HTMLButtonElement).click()
  })
  assert.ok(q('loop-browser-audition-kick1'))
  await act(async () => {
    ;(q('loop-browser-play-kick1') as HTMLButtonElement).click()
  })
  assert.deepEqual(toggles, [{ id: 'kick1', playing: true }])
  assert.equal((q('loop-browser-play-kick1') as HTMLButtonElement).textContent, 'Stop')
  await act(async () => {
    ;(q('loop-browser-play-kick1') as HTMLButtonElement).click()
  })
  assert.equal(toggles.at(-1)?.playing, false)
})

test('loop browser UI: drag start writes asset MIME with loop id', async () => {
  const store: Record<string, string> = {}
  const dt = {
    setData: (type: string, data: string) => {
      store[type] = data
    },
    getData: (type: string) => store[type] ?? '',
    types: [] as string[],
    effectAllowed: 'all',
    dropEffect: 'none'
  }
  Object.defineProperty(dt, 'types', {
    get: () => Object.keys(store)
  })

  act(() => root.render(h(LoopBrowser, { loops })))
  const row = q('loop-browser-row-pad1') as HTMLElement
  await act(async () => {
    const ev = new dom.window.Event('dragstart', { bubbles: true }) as Event & { dataTransfer: typeof dt }
    Object.defineProperty(ev, 'dataTransfer', { value: dt })
    row.dispatchEvent(ev)
  })
  assert.ok(store[LOOP_BROWSER_ASSET_MIME], 'asset MIME set')
  assert.deepEqual(decodeLoopBrowserDrag(store[LOOP_BROWSER_ASSET_MIME]), ['pad1'])
})
