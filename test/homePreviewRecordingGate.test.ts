import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { chorusMarkerOffsetSec } from '../src/shared/projectPreview'

/** Demo Song fixture: Chorus at bar 8, 120 BPM, 4/4 → 16 s (matches scripts/fixture-demo.mjs). */
test('Demo Song Chorus marker offset is > 0 (16 s at 120 BPM)', () => {
  const rate = 48000
  const barSec = (60 / 120) * 4
  const chorusSample = Math.round(8 * barSec * rate)
  assert.equal(chorusMarkerOffsetSec([{ sample: 0, name: 'Intro' }, { sample: chorusSample, name: 'Chorus' }], rate), 16)
  assert.ok(16 > 0)
})

test('main index wires setHomePreviewBlocked on recording take open/close', () => {
  const src = readFileSync(path.join(process.cwd(), 'src', 'main', 'index.ts'), 'utf8')
  assert.match(src, /setHomePreviewBlocked/)
  assert.match(src, /audio:rec:start/)
  assert.match(src, /setHomePreviewBlocked\(true\)/)
  assert.match(src, /setHomePreviewBlocked\(false\)/)
  assert.match(src, /setRecordingIdleListener\([\s\S]*setHomePreviewBlocked\(false\)/)
})
