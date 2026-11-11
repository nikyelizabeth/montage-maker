// Component test for the shared playhead head drag, ruler double-click loop and keyboard nudges (TimelineElementsV1 CP3).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act, useRef, useState } from 'react'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true

const { createRoot } = await import('react-dom/client')
const { Playhead } = await import('../src/renderer/src/ui/Playhead')
const { usePlayheadScrub } = await import('../src/renderer/src/ui/usePlayheadScrub')
const doc = dom.window.document

const seeks: number[] = []
const loops: Array<{ start: number; end: number }> = []

function Harness(): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [t, setT] = useState(0)
  const s = usePlayheadScrub({
    trackRef: ref, pps: 100, duration: 60, bpm: 120, stepSeconds: 0.5, beats: [1, 2, 3],
    sections: [{ start: 8, end: 16 }],
    onSeek: (v) => { seeks.push(v); setT(v) }, getTime: () => t, onLoop: (r) => loops.push(r)
  })
  return h('div', { ref, id: 'ruler', tabIndex: 0, onPointerDown: s.onRulerPointerDown, onDoubleClick: s.onRulerDoubleClick, onKeyDown: s.onKeyDown },
    h(Playhead, { left: t * 100, testId: 'ph', dragging: s.dragging, bubble: s.bubble, snapTag: s.snapTag, onScrubStart: s.onScrubStart }))
}

const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
act(() => root.render(h(Harness)))
after(() => { act(() => root.unmount()) })

function pointer(type: string, clientX: number, altKey = false): Event {
  const e = new dom.window.Event(type, { bubbles: true }) as Event & Record<string, unknown>
  Object.assign(e, { clientX, altKey, button: 0 })
  return e
}

test('dragging the head seeks, snaps to a beat within 8 px, and shows the bubble and snap tag', () => {
  const head = doc.querySelector('.ph-head') as HTMLElement
  act(() => { head.dispatchEvent(pointer('pointerdown', 300)) })
  assert.equal(seeks.at(-1), 3, 'x=300 at 100 px/s is 3.0 s, which is also the beat at 3')
  act(() => { dom.window.dispatchEvent(pointer('pointermove', 205)) })
  assert.equal(seeks.at(-1), 2, '2.05 s is within 8 px of beat 2')
  const bubble = doc.querySelector('.ph-bubble')
  assert.ok(bubble, 'bubble shown while dragging')
  assert.match(bubble!.textContent ?? '', /\d{3} \| \d \| \d{3} · \d{2}:\d{2}\.\d{3}/)
  assert.match(doc.querySelector('.ph-snaptag')?.textContent ?? '', /snap · beat/)
  act(() => { dom.window.dispatchEvent(pointer('pointermove', 202, true)) })
  assert.equal(seeks.at(-1), 2.02, 'Alt disables snapping')
  assert.equal(doc.querySelector('.ph-snaptag'), null)
  act(() => { dom.window.dispatchEvent(pointer('pointerup', 250)) })
  assert.equal(doc.querySelector('.ph-bubble'), null, 'bubble hidden after release')
  const n = seeks.length
  act(() => { dom.window.dispatchEvent(pointer('pointermove', 400)) })
  assert.equal(seeks.length, n, 'no seeks after release')
})

test('dragging the full-height hit strip at mid and lower heights scrubs with the same snap maths as the head', () => {
  const hit = doc.querySelector('[data-testid="ph-hit"]') as HTMLElement
  assert.ok(hit, 'full-height hit strip is present when scrubbing is enabled')
  assert.equal(hit.className, 'ph-hit')
  // JSDOM has no layout; heights are represented by successive pointerdowns on the same strip (top/mid/bottom all share .ph-hit).
  for (const x of [300, 205, 100]) {
    act(() => { hit.dispatchEvent(pointer('pointerdown', x)) })
    act(() => { dom.window.dispatchEvent(pointer('pointerup', x)) })
  }
  assert.equal(seeks.at(-3), 3, 'mid-height hit at x=300 snaps to beat 3 like the head')
  assert.equal(seeks.at(-2), 2, 'lower hit at x=205 snaps to beat 2')
  assert.equal(seeks.at(-1), 1, 'hit at x=100 snaps to beat 1')
})

test('hit strip takes priority only on itself; a clip neighbour still receives its own pointerdown', () => {
  // Contract: .ph is pointer-events:none in CSS; only .ph-hit / .ph-head are interactive. Structure + stopPropagation
  // on scrub start keep clip/trim/box-select working everywhere outside the ~10 px strip.
  const ph = doc.querySelector('[data-testid="ph"]') as HTMLElement
  const hit = doc.querySelector('.ph-hit') as HTMLElement
  const head = doc.querySelector('.ph-head') as HTMLElement
  assert.ok(ph && hit && head)
  assert.equal(ph.classList.contains('draggable'), true)
  assert.equal(hit.getAttribute('aria-hidden'), 'true')
  const clip = doc.createElement('div')
  clip.className = 'clip-neighbour'
  let clipHits = 0
  clip.addEventListener('pointerdown', () => { clipHits += 1 })
  ph.parentElement!.appendChild(clip)
  act(() => { clip.dispatchEvent(pointer('pointerdown', 450)) })
  assert.equal(clipHits, 1, 'pointer on clip space next to the playhead still reaches the clip')
  const n = seeks.length
  act(() => { hit.dispatchEvent(pointer('pointerdown', 450)) })
  assert.equal(seeks.length, n + 1, 'pointerdown on the hit strip starts a scrub (same path as the head)')
  assert.equal(seeks.at(-1), 4.5)
  act(() => { dom.window.dispatchEvent(pointer('pointerup', 450)) })
  assert.equal(clipHits, 1, 'clip was not hit by the playhead scrub')
  clip.remove()
})

test('dragging beyond the ends clamps to 0 and the duration', () => {
  const head = doc.querySelector('.ph-head') as HTMLElement
  act(() => { head.dispatchEvent(pointer('pointerdown', -50)) })
  assert.equal(seeks.at(-1), 0)
  act(() => { dom.window.dispatchEvent(pointer('pointermove', 99999)) })
  assert.equal(seeks.at(-1), 60)
  act(() => { dom.window.dispatchEvent(pointer('pointerup', 99999)) })
})

test('Home/End/Left/Right/Shift nudge the time', () => {
  const ruler = doc.getElementById('ruler') as HTMLElement
  const key = (k: string, shiftKey = false): void => { act(() => { ruler.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true })) }) }
  key('Home'); assert.equal(seeks.at(-1), 0)
  key('ArrowRight'); assert.equal(seeks.at(-1), 0.5)
  key('ArrowRight', true); assert.equal(seeks.at(-1), 2.5, 'Shift = one bar (2 s at 120 bpm 4/4)')
  key('ArrowLeft'); assert.equal(seeks.at(-1), 2)
  key('End'); assert.equal(seeks.at(-1), 60)
  const n = seeks.length
  key('a'); assert.equal(seeks.length, n, 'other keys ignored')
})

test('ruler double-click loops the section under the pointer, else one bar', () => {
  const ruler = doc.getElementById('ruler') as HTMLElement
  const dbl = (x: number): void => { const e = new dom.window.MouseEvent('dblclick', { bubbles: true, clientX: x }); act(() => { ruler.dispatchEvent(e) }) }
  dbl(1000)
  assert.deepEqual(loops.at(-1), { start: 8, end: 16 })
  dbl(450)
  assert.deepEqual(loops.at(-1), { start: 4, end: 6 })
})
