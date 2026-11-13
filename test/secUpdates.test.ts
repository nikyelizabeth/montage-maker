import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error plain .mjs script without types
import { parseAudit, compareVersions, formatReport } from '../scripts/sec-updates.mjs'

test('parseAudit reads severity counts and tolerates garbage', () => {
  const a = parseAudit(JSON.stringify({ metadata: { vulnerabilities: { low: 1, moderate: 2, high: 0, critical: 3, info: 0 } } }))
  assert.equal(a.ok, true)
  assert.equal(a.total, 6)
  assert.equal(a.critical, 3)
  assert.equal(parseAudit('not json').ok, false)
  assert.equal(parseAudit('{}').ok, false)
})

test('compareVersions orders dotted versions', () => {
  assert.equal(compareVersions('33.2.0', '33.10.0'), -1)
  assert.equal(compareVersions('v34.0.0', '34.0.0'), 0)
  assert.equal(compareVersions('35.0.1', '35.0.0'), 1)
})

test('formatReport flags updates and unreachable registry', () => {
  const audit = parseAudit(JSON.stringify({ metadata: { vulnerabilities: { low: 0, moderate: 0, high: 0, critical: 0, info: 0 } } }))
  const behind = formatReport({ electron: '33.0.0', latestElectron: '34.1.0', ffmpegPin: '6.1.1', audit })
  assert.match(behind, /UPDATE AVAILABLE/)
  assert.match(behind, /FFmpeg pin: 6\.1\.1/)
  assert.match(behind, /0 advisories/)
  assert.match(formatReport({ electron: '33.0.0', latestElectron: null, ffmpegPin: null, audit: parseAudit('') }), /registry unreachable[\s\S]*unavailable/)
})
