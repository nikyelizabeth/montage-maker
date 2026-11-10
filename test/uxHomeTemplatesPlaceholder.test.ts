/**
 * UX-home-templates-placeholder (F18): Home must not show a "Templates … not built yet" card.
 * Roadmap keeps project templates; the Create row already starts a project.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')

test('Home sidebar has no Templates placeholder card', () => {
  assert.doesNotMatch(hub, /aria-label=["']Templates["']/)
  assert.doesNotMatch(hub, /Project templates are not built yet/)
  assert.doesNotMatch(hub, /<h2>Templates<\/h2>/)
})

test('Home sidebar still has Jobs, What\'s new, and Library cards', () => {
  assert.match(hub, /aria-label=["']Jobs["']/)
  assert.match(hub, /aria-label=["']What's new["']/)
  assert.match(hub, /aria-label=["']Library["']/)
})
