import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STUDIO_ACCENT, WORKSPACE_MODES } from '../src/shared/workspaceMode'

// UX-shell-accent-line: every studio has an accent pair built only from theme tokens (no raw colours), and the pairs differ.
test('each studio has a token-only accent pair (shared shell line and wash)', () => {
  for (const mode of WORKSPACE_MODES) {
    const { from, to } = STUDIO_ACCENT[mode]
    assert.match(from, /^var\(--[a-z0-9-]+\)$/, `${mode} from`)
    assert.match(to, /^var\(--[a-z0-9-]+\)$/, `${mode} to`)
  }
})

test('studio accents are not all the same', () => {
  const pairs = new Set(WORKSPACE_MODES.map((m) => `${STUDIO_ACCENT[m].from}|${STUDIO_ACCENT[m].to}`))
  assert.equal(pairs.size, WORKSPACE_MODES.length)
})
