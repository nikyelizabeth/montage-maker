/**
 * FIX-UIREVIEW-CAP-record-core: held Record/Stop/Pause commands + session indicator helpers.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById, validateCommands } from '../src/shared/commands'
import {
  formatReplayBudget,
  formatReplayPreviewSummary,
  REPLAY_UI_PRESETS_SEC
} from '../src/renderer/src/components/CaptureRecordPanel'

test('validateCommands stays clean after capture.record/stop/pause', () => {
  assert.deepEqual(validateCommands(), [])
})

test('capture.record / capture.stop / capture.pause are registered and held (not only profiles/schedule)', () => {
  const record = commandById('capture.record')
  const stop = commandById('capture.stop')
  const pause = commandById('capture.pause')
  assert.ok(record)
  assert.ok(stop)
  assert.ok(pause)
  assert.match(record!.label, /Record screen/i)
  assert.match(stop!.label, /Stop screen recording/i)
  assert.equal(stop!.shortcut, 'Mod+Shift+Escape')
  assert.match(pause!.label, /Pause or resume/i)
  // Present in COMMANDS (Ctrl K) — task forbids adding them to exposed-commands.json.
  assert.ok(COMMANDS.some((c) => c.id === 'capture.stop'))
  assert.ok(COMMANDS.some((c) => c.id === 'capture.record'))
})

test('UI helpers still format Save-last budget lines', () => {
  assert.equal(formatReplayBudget({
    enabled: false, heldSeconds: 0, heldBytes: 0, maxBytes: 512 * 1024 * 1024, keepSeconds: 30, truncated: false
  }), 'Save last: off')
  assert.match(formatReplayBudget({
    enabled: true, heldSeconds: 12.4, heldBytes: 2_500_000, maxBytes: 512 * 1024 * 1024, keepSeconds: 30, truncated: false
  }), /Buffer 12s of 30s/)
  assert.equal(formatReplayPreviewSummary({ seconds: 10, chunks: 3, bytes: 3_000_000 }), '10 s · 3 chunks · 3.0 MB')
  for (const s of REPLAY_UI_PRESETS_SEC) {
    assert.ok(s >= 5 && s <= 600, String(s))
  }
})
