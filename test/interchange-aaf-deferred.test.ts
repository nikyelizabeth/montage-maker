import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatForFile } from '../src/main/interchange'
import { parseInterchange } from '../src/shared/interchange'

// IX-AAF-licence: AAF is deferred (docs/spec/pro-ingest-interchange.md). Nothing may advertise or pretend to read/write it.
test('AAF is deferred: no AAF format is exposed and .aaf is never treated as AAF', () => {
  assert.equal(formatForFile('mix.aaf'), 'otio') // export falls back to the default open format, never "aaf"
  assert.notEqual(String(formatForFile('mix.aaf')), 'aaf')
  let clips = 0
  try {
    const t = parseInterchange('AAFB binary', 'auto', 'mix.aaf').timeline
    clips = [...t.video, ...t.audio].reduce((n, tr) => n + tr.clips.length, 0)
  } catch {
    clips = 0 // refusing is fine
  }
  assert.equal(clips, 0, 'a .aaf file must not import as a timeline')
})
