import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseChapterLines, planChapters } from '../src/shared/podcast/chapters'
import { assignSpeaker, clampSpeakerGain, planLevels, pickableTracks, speakerSlots } from '../src/shared/podcast/preset'
import type { AudioTrack } from '../src/shared/types'

const track = (id: string, extra: Partial<AudioTrack> = {}): AudioTrack => ({ id, path: `C:\\x\\${id}.wav`, name: `${id}.wav`, duration: 60, ...extra })

test('two-speaker fixture: tracks map to slots, narration role is added, other slot is released', () => {
  const tracks = [track('a'), track('b')]
  assert.deepEqual(
    speakerSlots(tracks).map((s) => s.state),
    ['empty', 'empty']
  )
  assert.deepEqual(assignSpeaker(tracks, 1, 'a'), [{ id: 'a', speaker: 1, role: 'narration' }])
  const held = [track('a', { speaker: 1, role: 'narration' }), track('b')]
  assert.deepEqual(assignSpeaker(held, 1, 'b'), [{ id: 'a', speaker: undefined }, { id: 'b', speaker: 1, role: 'narration' }])
  assert.deepEqual(assignSpeaker(held, 1, null), [{ id: 'a', speaker: undefined }])
  assert.deepEqual(assignSpeaker(held, 1, 'a'), [], 'already assigned: nothing to change')
  assert.deepEqual(pickableTracks(held, 2).map((t) => t.id), ['b'], 'slot 2 cannot take speaker 1 track')
})

test('missing track is reported truthfully and does not touch the other speaker', () => {
  const s = speakerSlots([track('a', { speaker: 1, missing: true }), track('b', { speaker: 2 })])
  assert.equal(s[0].state, 'missing')
  assert.match(s[0].status, /missing/i)
  assert.equal(s[1].state, 'ready')
})

test('levels: podcast target is -16 LUFS / -1 dBTP, no-op when already set, prediction from the measured mix', () => {
  const none = planLevels(undefined, null)
  assert.equal(none.presetLufs, -16)
  assert.equal(none.truePeakMax, -1)
  assert.deepEqual(none.target, { target: -16 })
  assert.equal(none.prediction, null)
  assert.equal(planLevels(-16, -20).target, null)
  const p = planLevels(undefined, -22)
  assert.ok(p.prediction && p.prediction.gainDb > 0)
  assert.equal(clampSpeakerGain(30), 12)
  assert.equal(clampSpeakerGain(-30), -12)
  assert.equal(clampSpeakerGain(1.2), 1)
})

test('chapter lines parse m:ss and h:mm:ss, report bad lines, sort by time', () => {
  const r = parseChapterLines('1:05:00 Outro\r\n0:00 Intro\n\nnonsense\n2:75 Bad seconds\n12:30 Middle')
  assert.deepEqual(r.chapters, [
    { t: 0, name: 'Intro' },
    { t: 750, name: 'Middle' },
    { t: 3900, name: 'Outro' }
  ])
  assert.deepEqual(r.bad, [4, 5])
})

test('chapter plan: adds new, renames at the same time, never removes, YouTube rules reported', () => {
  const existing = [{ id: 'mk1', t: 0, name: 'Start', color: '#f5a524' }]
  const plan = planChapters(existing, [
    { t: 0, name: 'Intro' },
    { t: 60, name: 'Topic' },
    { t: 120, name: 'Outro' }
  ])
  assert.equal(plan.add, 2)
  assert.equal(plan.rename, 1)
  assert.deepEqual(plan.calls[0], { op: 'marker.set', args: { id: 'mk1', name: 'Intro' } })
  assert.ok(plan.calls.every((c) => c.op !== 'marker.remove'))
  assert.equal(plan.check.ok, true)
  const same = planChapters(existing, [{ t: 0, name: 'Start' }])
  assert.equal(same.calls.length, 0)
  assert.equal(same.same, 1)
  assert.equal(planChapters(undefined, [{ t: 5, name: 'Late' }]).check.ok, false)
})
