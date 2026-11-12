/**
 * UX-menus-dismiss-outside-click-and-idle: shared idle helpers + attachMenuDismiss + track ⋯ wiring.
 */
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import {
  MENU_IDLE_CLOSE_MS,
  idleCloseArm,
  idleCloseRemaining,
  idleCloseSetPaused,
  idleCloseShouldFire,
  isInsideMenu,
  openMenuCount,
  registerOpenMenu,
  resetOpenMenus
} from '../src/shared/menuDismiss'
import { attachMenuDismiss } from '../src/renderer/src/ui/menuDismissAttach'

beforeEach(() => resetOpenMenus())
afterEach(() => resetOpenMenus())

test('MENU_IDLE_CLOSE_MS is 8000 in one place', () => {
  assert.equal(MENU_IDLE_CLOSE_MS, 8000)
  const shared = readFileSync(new URL('../src/shared/menuDismiss.ts', import.meta.url), 'utf8')
  assert.match(shared, /export const MENU_IDLE_CLOSE_MS = 8000/)
})

test('idle timer: arms, pauses while hovered/focused, fires after deadline', () => {
  const t0 = 1_000_000
  let s = idleCloseArm(t0)
  assert.equal(idleCloseRemaining(s, t0), MENU_IDLE_CLOSE_MS)
  assert.equal(idleCloseShouldFire(s, t0 + MENU_IDLE_CLOSE_MS - 1), false)
  assert.equal(idleCloseShouldFire(s, t0 + MENU_IDLE_CLOSE_MS), true)

  s = idleCloseSetPaused(s, true, t0 + 100)
  assert.equal(s.paused, true)
  assert.equal(s.deadline, null)
  assert.equal(idleCloseShouldFire(s, t0 + 999_999), false)

  const t1 = t0 + 500
  s = idleCloseSetPaused(s, false, t1)
  assert.equal(s.paused, false)
  assert.equal(s.deadline, t1 + MENU_IDLE_CLOSE_MS)
  assert.equal(idleCloseShouldFire(s, t1 + MENU_IDLE_CLOSE_MS - 1), false)
  assert.equal(idleCloseShouldFire(s, t1 + MENU_IDLE_CLOSE_MS), true)
})

test('exclusive registry: opening a second menu closes the first', () => {
  const closed: string[] = []
  const u1 = registerOpenMenu(() => closed.push('a'))
  assert.equal(openMenuCount(), 1)
  const u2 = registerOpenMenu(() => closed.push('b'))
  assert.deepEqual(closed, ['a'])
  assert.equal(openMenuCount(), 1)
  u2()
  assert.equal(openMenuCount(), 0)
  u1()
})

test('isInsideMenu checks containment', () => {
  const dom = new JSDOM('<!doctype html><div id="m"><span id="in"></span></div><div id="out"></div>')
  const m = dom.window.document.getElementById('m')!
  const inn = dom.window.document.getElementById('in')!
  const out = dom.window.document.getElementById('out')!
  assert.equal(isInsideMenu(inn, [m]), true)
  assert.equal(isInsideMenu(out, [m]), false)
  assert.equal(isInsideMenu(null, [m]), false)
})

test('attachMenuDismiss: outside click, Esc, blur, scroll, idle (fake timers), second menu', () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="menu"></div><div id="elsewhere"></div></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true
  })
  const { window } = dom
  const menu = window.document.getElementById('menu')!
  const elsewhere = window.document.getElementById('elsewhere')!

  let now = 0
  const timers = new Map<ReturnType<typeof setTimeout>, { fn: () => void; at: number }>()
  let tid = 0
  const setT = (fn: () => void, ms: number): ReturnType<typeof setTimeout> => {
    const id = (++tid) as unknown as ReturnType<typeof setTimeout>
    timers.set(id, { fn, at: now + ms })
    return id
  }
  const clearT = (id: ReturnType<typeof setTimeout>): void => {
    timers.delete(id)
  }
  const advance = (ms: number): void => {
    now += ms
    for (const [id, t] of [...timers]) {
      if (t.at <= now) {
        timers.delete(id)
        t.fn()
      }
    }
  }

  const reasons: string[] = []
  const note = (r: string): void => {
    reasons.push(r)
  }
  const h2 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  const down = new window.MouseEvent('mousedown', { bubbles: true })
  Object.defineProperty(down, 'target', { value: elsewhere })
  window.dispatchEvent(down)
  assert.deepEqual(reasons, ['outside'])
  h2.dispose()

  reasons.length = 0
  const h3 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.deepEqual(reasons, ['escape'])
  h3.dispose()

  reasons.length = 0
  const h4 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  window.dispatchEvent(new window.Event('blur'))
  assert.deepEqual(reasons, ['blur'])
  h4.dispose()

  reasons.length = 0
  const scrollHost = window.document.createElement('div')
  window.document.body.appendChild(scrollHost)
  const h5 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  const sev = new window.Event('scroll', { bubbles: false })
  Object.defineProperty(sev, 'target', { value: scrollHost })
  window.document.dispatchEvent(sev)
  assert.ok(reasons.includes('scroll'), `got ${reasons.join(',')}`)
  h5.dispose()

  // Idle fires after MENU_IDLE_CLOSE_MS when not paused
  reasons.length = 0
  now = 0
  timers.clear()
  const h6 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  advance(MENU_IDLE_CLOSE_MS - 1)
  assert.equal(reasons.length, 0)
  advance(1)
  assert.deepEqual(reasons.slice(), ['idle'])
  h6.dispose()

  // Idle pauses while hovered
  reasons.length = 0
  now = 0
  timers.clear()
  const h7 = attachMenuDismiss({
    roots: () => [menu],
    onClose: note,
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  h7.setPaused(true)
  advance(MENU_IDLE_CLOSE_MS * 2)
  assert.equal(reasons.length, 0)
  h7.setPaused(false)
  advance(MENU_IDLE_CLOSE_MS - 1)
  assert.equal(reasons.length, 0)
  advance(1)
  assert.deepEqual(reasons.slice(), ['idle'])
  h7.dispose()

  // Second menu replaces the first
  reasons.length = 0
  now = 0
  timers.clear()
  const closed: string[] = []
  const a = attachMenuDismiss({
    roots: () => [menu],
    onClose: (r) => closed.push(`a:${r}`),
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  const b = attachMenuDismiss({
    roots: () => [menu],
    onClose: (r) => closed.push(`b:${r}`),
    now: () => now,
    setTimeout: setT,
    clearTimeout: clearT,
    target: window as unknown as Window & typeof globalThis
  })
  assert.ok(closed.some((c) => c.startsWith('a:')), `first closed: ${closed.join(',')}`)
  assert.equal(closed.find((c) => c.startsWith('a:')), 'a:replaced')
  a.dispose()
  b.dispose()
})

test('arrangement Add track context menu + mixer ⋯ use shared dismiss', () => {
  // Owner FIX-add-track-via-right-click: track-list ⋯ / Add audio removed; right-click uses ContextMenu → Popup.
  const arr = readFileSync(new URL('../src/renderer/src/components/music/Arrangement.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(arr, /DetailsMenu/)
  assert.doesNotMatch(arr, /data-testid="arr-track-menu"/)
  assert.match(arr, /ContextMenu/)
  assert.match(arr, /openAddTrackContext/)

  const details = readFileSync(new URL('../src/renderer/src/ui/DetailsMenu.tsx', import.meta.url), 'utf8')
  assert.match(details, /useMenuDismiss/)

  const popup = readFileSync(new URL('../src/renderer/src/components/Popup.tsx', import.meta.url), 'utf8')
  assert.match(popup, /useMenuDismiss/)

  const mixer = readFileSync(new URL('../src/renderer/src/components/music/Mixer.tsx', import.meta.url), 'utf8')
  assert.match(mixer, /DetailsMenu/)
  assert.match(mixer, /data-testid="mixer-menu"/)
})
