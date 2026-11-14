import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clearProtectedClipboard,
  normalizeProtectedClipboardPrefs,
  setProtectedClipboardPrefs,
  writeProtectedClipboard
} from '../src/main/protectedClipboard'

function harness(): {
  text: string
  excluded: number
  deps: Parameters<typeof writeProtectedClipboard>[1]
  timers: { fn: () => void; ms: number }[]
} {
  let text = ''
  const timers: { fn: () => void; ms: number }[] = []
  let excluded = 0
  const deps = {
    writeText: (t: string): void => {
      text = t
    },
    readText: (): string => text,
    clear: (): void => {
      text = ''
    },
    markExcluded: (): void => {
      excluded++
    },
    setTimer: (fn: () => void, ms: number): ReturnType<typeof setTimeout> => {
      timers.push({ fn, ms })
      return 1 as unknown as ReturnType<typeof setTimeout>
    },
    clearTimer: (): void => {
      timers.length = 0
    }
  }
  return {
    get text() {
      return text
    },
    set text(v: string) {
      text = v
    },
    get excluded() {
      return excluded
    },
    deps,
    timers
  }
}

test('normalize prefs: default 60s, blockCopy off, clamp', () => {
  assert.deepEqual(normalizeProtectedClipboardPrefs(undefined), { clearAfterMs: 60_000, blockCopy: false })
  assert.equal(normalizeProtectedClipboardPrefs({ clearAfterMs: -5, blockCopy: true }).clearAfterMs, 0)
  assert.equal(normalizeProtectedClipboardPrefs({ clearAfterMs: 99999999 }).clearAfterMs, 30 * 60_000)
})

test('writeProtectedClipboard marks excluded, schedules clear, clears on lock', () => {
  const h = harness()
  setProtectedClipboardPrefs({ clearAfterMs: 60_000, blockCopy: false })
  assert.equal(writeProtectedClipboard('secret', h.deps).ok, true)
  assert.equal(h.text, 'secret')
  assert.equal(h.excluded, 1)
  assert.equal(h.timers[0]?.ms, 60_000)
  clearProtectedClipboard(h.deps)
  assert.equal(h.text, '')
})

test('blockCopy refuses writing', () => {
  const h = harness()
  setProtectedClipboardPrefs({ clearAfterMs: 60_000, blockCopy: true })
  assert.deepEqual(writeProtectedClipboard('x', h.deps), { ok: false, reason: 'blocked' })
  assert.equal(h.text, '')
})

test('timer clear only removes our text', () => {
  const h = harness()
  setProtectedClipboardPrefs({ clearAfterMs: 1000, blockCopy: false })
  writeProtectedClipboard('mine', h.deps)
  h.timers[0]!.fn()
  assert.equal(h.text, '')
  writeProtectedClipboard('mine2', h.deps)
  h.text = 'replaced-by-user'
  h.timers[0]!.fn()
  assert.equal(h.text, 'replaced-by-user')
})
