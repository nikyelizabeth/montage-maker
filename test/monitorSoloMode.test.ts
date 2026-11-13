import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nextSoloMode, SOLO_MODES } from '../src/renderer/src/store/musicMonitor'
import { COMMANDS } from '../src/shared/commands'

// MX2j cp3: Ctrl K "Solo mode" cycles In place -> AFL -> PFL -> In place; no default key.
test('solo mode cycle steps through in place, AFL, PFL and wraps', () => {
  assert.deepEqual([...SOLO_MODES], ['in-place', 'afl', 'pfl'])
  assert.equal(nextSoloMode('in-place'), 'afl')
  assert.equal(nextSoloMode('afl'), 'pfl')
  assert.equal(nextSoloMode('pfl'), 'in-place')
  // A value main never sends still lands on a valid mode.
  assert.equal(nextSoloMode('bogus' as never), 'in-place')
})

test('music.soloMode is a Ctrl K command without a default key, and the panel offers the three modes', () => {
  const c = COMMANDS.find((x) => x.id === 'music.soloMode')
  assert.ok(c, 'music.soloMode registered')
  assert.equal(c.shortcut ?? null, null)
  assert.equal(c.scope, 'music')
  const panel = readFileSync(new URL('../src/renderer/src/components/music/MonitorPanel.tsx', import.meta.url), 'utf8')
  for (const id of ['monitor-solo-inplace', 'monitor-solo-afl', 'monitor-solo-pfl']) assert.ok(panel.includes(id), id)
  assert.match(panel, /label="Solo mode"/)
})
