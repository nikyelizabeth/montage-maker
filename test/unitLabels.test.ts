import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('unit labels stay on one line (nowrap, no shrink, no wrap-anywhere)', () => {
  const m = /(\.unit,[^{]*)\{([^}]*)\}/.exec(css)
  assert.ok(m, 'shared unit-label rule exists')
  assert.match(m[1], /input \+ \.muted/)
  assert.match(m[1], /select \+ \.muted/)
  assert.match(m[2], /white-space:\s*nowrap/)
  assert.match(m[2], /overflow-wrap:\s*normal/)
  assert.match(m[2], /flex-shrink:\s*0/)
})

test('other muted text in a row can wrap, so it never widens the panel', () => {
  const m = /(\.field > \.muted,[^{]*)\{([^}]*)\}/.exec(css)
  assert.ok(m, 'wrapping rule for muted descriptions exists')
  assert.doesNotMatch(m[2], /white-space:\s*nowrap/)
  assert.match(m[2], /min-width:\s*0/)
})

test('flex field rows wrap instead of squeezing their children', () => {
  const m = /\.settings \.field \{([^}]*)\}/.exec(css)
  assert.ok(m)
  assert.match(m[1], /flex-wrap:\s*wrap/)
})
