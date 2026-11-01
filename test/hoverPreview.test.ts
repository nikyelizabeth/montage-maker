import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOVER_DELAY_MS, HoverController, hoverSource, type HoverTarget } from '../src/renderer/src/hover/hoverPreview'
import { HELP_TOPICS } from '../src/shared/helpTopics'

/** Manual timers: run(ms) fires everything due by then. */
function fakeTimers() {
  let now = 0
  let next = 1
  const timers = new Map<number, { at: number; fn: () => void }>()
  return {
    setTimer: (fn: () => void, ms: number) => {
      timers.set(next, { at: now + ms, fn })
      return next++
    },
    clearTimer: (id: number) => void timers.delete(id),
    run(ms: number) {
      now += ms
      for (const [id, t] of [...timers]) if (t.at <= now) {
        timers.delete(id)
        t.fn()
      }
    },
    get pending() {
      return timers.size
    }
  }
}

function card(log: string[], name: string): HoverTarget {
  return { start: () => log.push(`start ${name}`), stop: () => log.push(`stop ${name}`) }
}

test('hover starts only after the delay; leaving first cancels it', () => {
  const t = fakeTimers()
  const log: string[] = []
  const c = new HoverController(t)
  const a = card(log, 'a')
  c.enter(a)
  t.run(HOVER_DELAY_MS - 1)
  assert.deepEqual(log, [])
  c.stop(a)
  t.run(1000)
  assert.deepEqual(log, [])
  assert.equal(t.pending, 0)
  c.enter(a)
  t.run(HOVER_DELAY_MS)
  assert.deepEqual(log, ['start a'])
  assert.ok(c.isActive(a))
  c.stop(a)
  assert.deepEqual(log, ['start a', 'stop a'])
  assert.ok(!c.isActive(a))
})

test('at most one preview: a new one stops the old and tells other windows', () => {
  const t = fakeTimers()
  const log: string[] = []
  let posts = 0
  const c = new HoverController({ ...t, post: () => posts++ })
  const a = card(log, 'a')
  const b = card(log, 'b')
  c.enter(a)
  t.run(HOVER_DELAY_MS)
  // Moving to b before its delay keeps a playing until b starts; only one timer is ever pending.
  c.enter(b)
  c.enter(a)
  assert.equal(t.pending, 0, 'entering the playing card again schedules nothing')
  c.enter(b)
  assert.equal(t.pending, 1)
  t.run(HOVER_DELAY_MS)
  assert.deepEqual(log, ['start a', 'stop a', 'start b'])
  assert.equal(posts, 2)
  // A message from another window (or blur, locking, a workspace switch) stops everything.
  c.enter(a)
  c.stopAll()
  t.run(1000)
  assert.deepEqual(log, ['start a', 'stop a', 'start b', 'stop b'])
  // Stopping a card that isn't playing does nothing.
  c.stop(a)
  assert.equal(log.length, 4)
})

test('autoplay off (setting or reduced motion) disables hover but the ▶ button still toggles', () => {
  const t = fakeTimers()
  const log: string[] = []
  const c = new HoverController(t)
  c.autoplay = false
  const a = card(log, 'a')
  c.enter(a)
  t.run(1000)
  assert.deepEqual(log, [])
  c.toggle(a)
  assert.deepEqual(log, ['start a'])
  c.toggle(a)
  assert.deepEqual(log, ['start a', 'stop a'])
  // The button cancels a pending hover start for another card.
  c.autoplay = true
  const b = card(log, 'b')
  c.enter(b)
  c.toggle(a)
  t.run(1000)
  assert.deepEqual(log, ['start a', 'stop a', 'start a'])
})

test('source: GIF as an image, video from its preview copy or the original; never remote URLs', () => {
  const url = (f: string) => `media://local/${encodeURIComponent(f)}`
  assert.deepEqual(hoverSource('gif', 'C:\\a.gif', null, url), { as: 'img', url: url('C:\\a.gif') })
  assert.deepEqual(hoverSource('video', 'C:\\v.mov', 'C:\\proxies\\x.mp4', url), { as: 'video', url: url('C:\\proxies\\x.mp4') })
  assert.deepEqual(hoverSource('video', 'C:\\v.mp4', null, url), { as: 'video', url: url('C:\\v.mp4') })
  assert.deepEqual(hoverSource('video', 'mmlib:0f8c.mp4', null, url), { as: 'video', url: url('mmlib:0f8c.mp4') })
  assert.equal(hoverSource('image', 'C:\\a.jpg', null, url), null)
  assert.equal(hoverSource('video', 'https://example.com/v.mp4', null, url), null)
  assert.equal(hoverSource('gif', 'http://example.com/a.gif', null, url), null)
  assert.equal(hoverSource('video', '', null, url), null)
})

test('help mentions hover previews in the Library and Getting started topics', () => {
  const text = (id: string) => JSON.stringify(HELP_TOPICS.find((t) => t.id === id))
  assert.match(text('library'), /▶ button/)
  assert.match(text('getting-started'), /muted preview/)
})
