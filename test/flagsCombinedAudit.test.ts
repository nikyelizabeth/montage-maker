/**
 * R14-flags-audit (MT-3): Combined / mastering temporary flags stay registered in docs/FLAGS.md
 * with owner, purpose and retirement evidence. Never claim a removal when criteria are unmet.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, test } from 'node:test'
import { COMBINED_EXPORT_MIX, combinedMusicDecision } from '../src/main/renderCombinedMix'
import { TRANSPORT_FOLLOW } from '../src/renderer/src/preview/followTransport'

const FLAGS_MD = readFileSync(path.join(process.cwd(), 'docs', 'FLAGS.md'), 'utf8')

function rowFor(flag: string): string {
  const lines = FLAGS_MD.split(/\r?\n/)
  const row = lines.find((l) => l.startsWith('|') && l.includes(flag))
  assert.ok(row, `docs/FLAGS.md must have a register row for ${flag}`)
  return row!
}

function cells(row: string): string[] {
  return row
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())
}

describe('R14-flags-audit Combined / mastering register', () => {
  test('COMBINED_EXPORT_MIX stays dark and is registered with recovery + retirement', () => {
    assert.equal(COMBINED_EXPORT_MIX, false)
    const c = cells(rowFor('COMBINED_EXPORT_MIX'))
    assert.equal(c.length, 5)
    assert.match(c[0], /COMBINED_EXPORT_MIX/)
    assert.match(c[1], /renderCombinedMix/)
    assert.match(c[2], /Audio\/video/)
    assert.match(c[3], /Dark/i)
    assert.match(c[3], /Recovery|fallback|video audio only/i)
    assert.match(c[4], /retire|Turn on|keeping the video-only/i)
    assert.match(c[4], /Do not remove/i)
  })

  test('TRANSPORT_FOLLOW is on and registered with recovery + retirement', () => {
    assert.equal(TRANSPORT_FOLLOW, true)
    const c = cells(rowFor('TRANSPORT_FOLLOW'))
    assert.equal(c.length, 5)
    assert.match(c[0], /TRANSPORT_FOLLOW/)
    assert.match(c[1], /followTransport/)
    assert.match(c[2], /Audio\/video/)
    assert.match(c[3], /Recovery|fallback|preview clock stays master/i)
    assert.match(c[4], /real-device|Quick view|Do not remove/i)
  })

  test('combinedMusicDecision recovery: off / warn / mix', () => {
    assert.equal(combinedMusicDecision({ flag: false, batch: 0, hasMusic: true, hasHook: true }), 'off')
    assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: false, hasHook: true }), 'off')
    assert.equal(combinedMusicDecision({ flag: true, batch: 1, hasMusic: true, hasHook: true }), 'warn')
    assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: true, hasHook: false }), 'warn')
    assert.equal(combinedMusicDecision({ flag: true, batch: 0, hasMusic: true, hasHook: true }), 'mix')
  })

  test('audit section records no Combined/mastering removals', () => {
    assert.match(FLAGS_MD, /Combined \/ mastering audit \(R14-flags-audit/)
    assert.match(FLAGS_MD, /Removals planned: none/)
    assert.match(FLAGS_MD, /TRANSPORT_FOLLOW` \| Registered above; on; retirement criteria \*\*not met\*\*/)
    assert.match(FLAGS_MD, /COMBINED_EXPORT_MIX` \| Registered above; \*\*dark\*\*; enable criteria \*\*not met\*\*/)
  })
})
