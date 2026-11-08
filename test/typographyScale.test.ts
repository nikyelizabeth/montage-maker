import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const styles = readFileSync('src/renderer/src/styles.css', 'utf8')
const tokens = readFileSync('src/renderer/src/ui/tokens.css', 'utf8')
const fonts = readFileSync('src/renderer/src/fonts/fonts.css', 'utf8')

test('bundled font families are declared offline (no remote url)', () => {
  for (const f of ['Inter', 'Space Grotesk', 'Share Tech Mono', 'Courier Prime']) assert.ok(fonts.includes(`font-family: '${f}'`), f)
  assert.ok(!/url\(\s*['"]?https?:/.test(fonts))
})

test('type tokens name the bundled families first', () => {
  assert.match(tokens, /--font-family-ui:\s*Inter/)
  assert.match(tokens, /--font-family-display:\s*'Space Grotesk'/)
  assert.match(tokens, /--font-family-counter:\s*'Share Tech Mono'/)
  assert.match(tokens, /--font-family-script:\s*'Courier Prime'/)
  assert.match(tokens, /--wordmark-montage-spacing:\s*5px/)
  assert.match(tokens, /--wordmark-mirage-spacing:\s*7px/)
})

test('wordmark and counters use the scale', () => {
  assert.match(styles, /\.brand-wordmark-montage \{ font-weight: 700; letter-spacing: var\(--wordmark-montage-spacing\)/)
  assert.match(styles, /\.brand-wordmark-mirage \{ font-weight: 400; letter-spacing: var\(--wordmark-mirage-spacing\)/)
  assert.match(styles, /\.transport-time, \.timecode[^{]*\{ font-family: var\(--font-family-counter\); font-variant-numeric: tabular-nums/)
  assert.match(styles, /\.script-line \{ font-family: var\(--font-family-script\)/)
})
