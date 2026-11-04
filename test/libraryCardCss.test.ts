import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// QA3b: at DPR 2 a tall picture pushed the card name below the fixed card height (clipped on the second row).
test('Library card: the thumbnail may shrink so the name stays inside the fixed card height', () => {
  const css = readFileSync('src/renderer/src/styles.css', 'utf8')
  const rule = css.match(/\.lib-card \.thumb \{[^}]*\}/)?.[0] ?? ''
  assert.match(rule, /flex:\s*1 1 0/)
  assert.match(rule, /min-height:\s*0/)
  assert.match(css, /\.lib-card > :not\(\.thumb\) \{\s*flex: none;/)
})
