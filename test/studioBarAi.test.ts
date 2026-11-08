import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const header = readFileSync('src/renderer/src/components/Header.tsx', 'utf8')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('AI button exists only when the assistant is shown, toggles, and is pressed-aware', () => {
  assert.match(header, /const aiButton = p\.assistantShown \? \(/)
  assert.match(header, /aria-label="AI Assistant"/)
  assert.match(header, /aria-pressed=\{!!p\.assistantOpen\}/)
  assert.match(header, /title="Assistant \(AI\)"/)
  assert.match(header, /onClick=\{p\.onAssistant\}/)
})

test('studio bars keep the estimate chip in the bar and collapse it to the short form when narrow', () => {
  assert.match(header, /short=\{!wide\}/)
  assert.match(header, /\{estimateChip\}/)
  assert.match(header, /label: 'Export estimate…'/)
})

test('AI button gradient uses the brand tokens only', () => {
  const block = css.slice(css.indexOf('\n.ai-btn {'), css.indexOf('\n.ai-btn.active'))
  assert.ok(block.length > 20 && block.length < 1500)
  assert.match(block, /var\(--brand-a\), var\(--brand-b\)/)
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b/)
})
