// A file's clip speeds are brought into the supported range (0.25..4) when a project is loaded.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeProject, normalizeSpeeds } from '../src/shared/montage/migrate'
import { SPEED_MAX, SPEED_MIN } from '../src/shared/montage/speed'
import type { Project } from '../src/shared/types'
import { scenePlans } from './sceneFixture'

function withSpeeds(speeds: unknown[]): Project {
  const { project } = scenePlans({}, ['2x1'], 2)
  const clips = project.arrangement.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips))
  speeds.forEach((v, i) => {
    ;(clips[i] as { speed?: unknown }).speed = v
  })
  return project
}
const speedsOf = (p: Project): unknown[] => p.arrangement.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips)).map((c) => c.speed)

test('migrate clamps speed to the supported range and drops junk', () => {
  const p = normalizeProject(withSpeeds([9, 0.01, -2, 'fast', null, NaN, 2, 1.0004]) as never)
  const got = speedsOf(p).slice(0, 8)
  assert.deepEqual(got.slice(0, 2), [SPEED_MAX, SPEED_MIN])
  assert.equal(got[2], SPEED_MIN) // below the range
  assert.equal(got[3], undefined) // not a number
  assert.equal(got[4], undefined)
  assert.equal(got[5], undefined)
  assert.equal(got[6], 2) // a valid speed is kept
  assert.equal(got[7], undefined) // rounds to 1: normal playback
  for (const v of speedsOf(p)) assert.ok(v === undefined || (typeof v === 'number' && v >= SPEED_MIN && v <= SPEED_MAX))
})

test('normalizeSpeeds returns the same object when every speed is fine', () => {
  const p = withSpeeds([2, 0.5, 1])
  assert.equal(normalizeSpeeds(p.arrangement), p.arrangement)
})

test('normalizeSpeeds keeps conform speeds below SPEED_MIN; without conform still clamps', () => {
  const p = withSpeeds([0.1, 0.1])
  const clips = p.arrangement.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips))
  ;(clips[0] as { conform?: boolean }).conform = true
  const out = normalizeProject(p as never)
  const got = speedsOf(out).slice(0, 2)
  assert.equal(got[0], 0.1)
  assert.equal((out.arrangement.scenes[0].panels[0].clips[0] as { conform?: boolean }).conform, true)
  assert.equal(got[1], SPEED_MIN)
})
