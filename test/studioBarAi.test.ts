import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const header = [
  readFileSync('src/renderer/src/components/Header.tsx', 'utf8'),
  readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8'),
  readFileSync('src/renderer/src/components/headerOverflow.ts', 'utf8')
].join('\n')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('AI button exists only when the assistant is shown, toggles, and is pressed-aware', () => {
  assert.match(header, /function HeaderAiButton/)
  assert.match(header, /if \(!shown\) return null/)
  assert.match(header, /aria-label="AI Assistant"/)
  assert.match(header, /aria-pressed=\{!!open\}/)
  assert.match(header, /title="Assistant \(AI\)"/)
  assert.match(header, /onClick=\{onClick\}/)
})

test('studio bars keep the estimate chip in the bar and collapse it to the short form when narrow', () => {
  // F2: short form below 1440 (same threshold as before; studioBarLayout owns mode/AI give-way).
  assert.match(header, /short=\{(?:p\.)?width < 1440\}/)
  assert.match(header, /ToolbarEstimate/)
  assert.match(header, /label: 'Export estimate…'/)
})

test('AI button gradient uses the brand tokens only', () => {
  const block = css.slice(css.indexOf('\n.ai-btn {'), css.indexOf('\n.ai-btn.active'))
  assert.ok(block.length > 20 && block.length < 1500)
  assert.match(block, /var\(--brand-a\), var\(--brand-b\)/)
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b/)
})
