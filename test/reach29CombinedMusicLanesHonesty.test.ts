/**
 * REACH-29: Combined energy/cuts/pulse cannot go LIVE (no model, commands, or overlay UI).
 * Honesty path: CombinedMusicLanes must not advertise unfinished lanes; no fake commands.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { COMMANDS, commandById } from '../src/shared/commands'

const root = process.cwd()
const lanesSrc = readFileSync(
  path.join(root, 'src/renderer/src/components/music/CombinedMusicLanes.tsx'),
  'utf8'
)
const workspaceHelp = readFileSync(path.join(root, 'docs/help/music-video/workspace.md'), 'utf8')

test('REACH-29: CombinedMusicLanes does not advertise energy/cuts/pulse as not-built product copy', () => {
  assert.ok(/CombinedMusicLanes/.test(lanesSrc) || /export function CombinedMusicLanes/.test(lanesSrc))
  assert.ok(
    !/Features not built yet \(energy curve, cuts, pulse\)/i.test(lanesSrc),
    'teaser “not built yet (energy curve, cuts, pulse)” must be removed'
  )
  assert.ok(!/energy curve/i.test(lanesSrc), 'source must not name energy curve as a pending UI lane')
  assert.ok(!/\bpulse\b/i.test(lanesSrc), 'source must not name pulse as a pending UI lane')
  assert.ok(/arrangement tracks only/i.test(lanesSrc), 'comment should state arrangement-only honesty')
})

test('REACH-29: no energy/cuts/pulse overlay commands in the registry', () => {
  const banned = [
    'combined.energy',
    'combined.cuts',
    'combined.pulse',
    'music.energyCurve',
    'music.pulseLane',
    'music.cutsLane',
    'timeline.energy',
    'timeline.pulse'
  ]
  for (const id of banned) {
    assert.equal(commandById(id), undefined, id)
  }
  assert.ok(
    !COMMANDS.some((c) => /energy curve|pulse lane|cuts lane/i.test(`${c.id} ${c.label} ${c.description ?? ''}`)),
    'no registry row may advertise energy/cuts/pulse overlay lanes'
  )
})

test('REACH-29: Music Video workspace help states arrangement-only band (no overlay lanes)', () => {
  assert.ok(/Music band under the timeline/i.test(workspaceHelp))
  assert.ok(/does \*\*not\*\* add separate energy-curve/i.test(workspaceHelp) || /does not add separate energy-curve/i.test(workspaceHelp))
  assert.ok(/REACH-29/i.test(workspaceHelp))
})
