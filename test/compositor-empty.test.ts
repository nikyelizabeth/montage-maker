import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PanelPaint } from '../src/renderer/src/preview/compositor'

// The renderer modules touch `window` when they load; a bare object is enough here (no canvas is created).
;(globalThis as unknown as { window: object }).window = globalThis
const { paint } = await import('../src/renderer/src/preview/compositor')

/** A recording stand-in for a canvas context: only what `paint` calls for panels without a picture. */
function fakeContext(): { g: CanvasRenderingContext2D; fills: { color: string; rect: number[] }[] } {
  const fills: { color: string; rect: number[] }[] = []
  const state: Record<string, unknown> = { fillStyle: '#000000' }
  const g = new Proxy(state, {
    get: (t, k: string) => {
      if (k === 'canvas') return { width: 200, height: 100 }
      if (k === 'fillRect') return (x: number, y: number, w: number, h: number) => fills.push({ color: String(t['fillStyle']), rect: [x, y, w, h] })
      if (k in t) return t[k]
      return () => {}
    },
    set: (t, k: string, v) => ((t[k] = v), true)
  }) as unknown as CanvasRenderingContext2D
  return { g, fills }
}

const empty = (rect: { x: number; y: number; w: number; h: number }): PanelPaint => ({ rect, flip: 'none', frame: null, filter: 'none', fit: 'contain', focusX: 0.5, focusY: 0.5, blur: 0 })

test('a Fit picture\'s bars are the background too, over whatever lies behind the cell', () => {
  const { g, fills } = fakeContext()
  const shown: PanelPaint = { ...empty({ x: 0, y: 0, w: 100, h: 50 }), frame: { source: {} as CanvasImageSource, w: 40, h: 40 } }
  paint(g, 1, '#112233', [shown])
  assert.deepEqual(fills.at(-1), { color: '#112233', rect: [0, 0, 100, 50] })
  assert.equal(fills.length, 2)
})

test('an empty panel is painted with the project background (as the export paints its filler)', () => {
  const { g, fills } = fakeContext()
  paint(g, 1, '#3366cc', [empty({ x: 20, y: 10, w: 50, h: 40 })])
  // The whole frame first, then the empty panel's own cell, both in the background colour.
  assert.deepEqual(fills, [
    { color: '#3366cc', rect: [0, 0, 200, 100] },
    { color: '#3366cc', rect: [20, 10, 50, 40] }
  ])
})
