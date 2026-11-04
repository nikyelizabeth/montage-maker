import assert from 'node:assert/strict'
import test from 'node:test'
import { createScrollMemory, type ScrollEl } from '../src/renderer/src/scrollMemory'

function fakeEl(): ScrollEl & { fire: (top: number) => void; listeners: number } {
  const ls = new Set<() => void>()
  const el = {
    scrollTop: 0,
    get listeners() {
      return ls.size
    },
    addEventListener: (_t: 'scroll', cb: () => void) => void ls.add(cb),
    removeEventListener: (_t: 'scroll', cb: () => void) => void ls.delete(cb),
    fire(top: number) {
      el.scrollTop = top
      ls.forEach((f) => f())
    }
  }
  return el
}

test('scroll position survives unmount and remount, per region', () => {
  const m = createScrollMemory((fn) => fn())
  const a = fakeEl()
  m.ref('right')(a)
  a.fire(340)
  m.ref('right')(null)
  assert.equal(a.listeners, 0, 'listener removed on unmount')
  const b = fakeEl()
  m.ref('right')(b)
  assert.equal(b.scrollTop, 340)
  const c = fakeEl()
  m.ref('left')(c)
  assert.equal(c.scrollTop, 0, 'another region is independent')
})

test('refs are stable and repeated attach does not leak listeners', () => {
  const m = createScrollMemory((fn) => fn())
  assert.equal(m.ref('left'), m.ref('left'))
  const a = fakeEl()
  for (let i = 0; i < 5; i++) {
    m.ref('left')(a)
    m.ref('left')(null)
  }
  m.ref('left')(a)
  assert.equal(a.listeners, 1)
})
