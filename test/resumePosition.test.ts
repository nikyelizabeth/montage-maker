import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  parseResumeMap,
  repairResumePosition,
  resumeActionLabel,
  resumeStatusLine
} from '../src/shared/resumePosition'

test('repairResumePosition: rejects garbage and zero positions', () => {
  assert.equal(repairResumePosition(null), null)
  assert.equal(repairResumePosition({ file: 'a', kind: 'music' }), null)
  assert.equal(repairResumePosition({ file: 'a', kind: 'music', samples: 0 }), null)
  assert.equal(repairResumePosition({ file: 'a', kind: 'nope', bar: 3 }), null)
})

test('repairResumePosition + labels: bar / frame from real fields only', () => {
  const bar = repairResumePosition({ file: 'C:/a.montage.json', kind: 'music', samples: 48000, bar: 43, beat: 3, at: 1 })
  assert.ok(bar)
  assert.equal(resumeActionLabel(bar), 'Resume at bar 43 | 3')
  assert.equal(resumeStatusLine(bar), 'bar 43 | 3')

  const frame = repairResumePosition({ file: 'C:/b.montage.json', kind: 'video', seconds: 12.5, frame: 375, at: 2 })
  assert.ok(frame)
  assert.equal(resumeActionLabel(frame), 'Resume at frame 375')
  assert.equal(resumeStatusLine(null), null)
})

test('parseResumeMap: drops bad entries, keys by file', () => {
  const map = parseResumeMap(
    JSON.stringify({
      'C:/good.montage.json': { kind: 'combined', bar: 10, samples: 100, at: 9 },
      'C:/bad.montage.json': { kind: 'video' }
    })
  )
  assert.equal(Object.keys(map).length, 1)
  assert.equal(map['C:/good.montage.json']?.bar, 10)
})
