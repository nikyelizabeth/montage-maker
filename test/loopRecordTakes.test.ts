import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { recordingCommands, type RecordedFile } from '../src/shared/music/recordedTakes'
import { COMP_CAPS } from '../src/shared/music/comping'
import { expectedTakes, planRecording } from '../src/shared/music/punch'
import { TempoMap } from '../src/shared/music/timebase'

let n = 0
const id = (): string => `id${++n}`
const file = (over: Partial<RecordedFile> = {}): RecordedFile => ({ file: 'C:\\rec\\a.wav', timelinePos: 48000, frames: 96000, channels: 1, sampleRate: 48000, cycle: 0, ...over })

function apply(s: MusicSection, cmd: MusicCommand): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
function record(s: MusicSection, takes: RecordedFile[]): MusicSection {
  const plan = recordingCommands(s, 48000, [{ track: 0, takes }], id)
  assert.deepEqual(plan.problems, [])
  return apply(s, { op: 'batch', label: 'Record', commands: plan.commands })
}
const trackWithLane = (): MusicSection => {
  const s = apply(emptyMusicSection(), { op: 'addTrack', id: 'v', name: 'Lead vocal' })
  return { ...s, takeLanes: [{ id: 'lane', trackId: 'v', takeIds: [] }] }
}

test('record / stop / record on a track with a take lane collects every single pass in that lane', () => {
  let s = trackWithLane()
  s = record(s, [file({ file: 'C:\\rec\\1.wav' })])
  s = record(s, [file({ file: 'C:\\rec\\2.wav' })])
  assert.equal(s.takeLanes!.length, 1, 'no second lane')
  assert.equal(s.takeLanes![0]!.takeIds.length, 2)
  assert.equal(s.takes!.length, 2)
  assert.equal(s.tracks[0]!.clips!.length, 2, 'clips stay as before (overdub)')
  assert.equal(s.comps, undefined, 'no comp is made on its own')
})

test('a loop recording onto a track that already has takes appends to its lane', () => {
  let s = record(emptyMusicSection(), [0, 1].map((cycle) => file({ cycle, file: `C:\\rec\\a${cycle}.wav` })))
  const laneId = s.takeLanes![0]!.id
  s = record(s, [0, 1, 2].map((cycle) => file({ cycle, file: `C:\\rec\\b${cycle}.wav` })))
  assert.equal(s.takeLanes!.length, 1)
  assert.equal(s.takeLanes![0]!.id, laneId)
  assert.equal(s.takeLanes![0]!.takeIds.length, 5)
})

test('with a comp the newest take is painted into it over its range; other regions and fades stay; one undo step', () => {
  let s = record(emptyMusicSection(), [0, 1].map((cycle) => file({ cycle, timelinePos: 0, frames: 96000, file: `C:\\rec\\a${cycle}.wav` })))
  const [t0, t1] = s.takeLanes![0]!.takeIds as [string, string]
  s = apply(s, { op: 'setComp', trackId: s.tracks[0]!.id, id: 'comp', picks: [{ takeId: t0, start: 0, end: 48000 }, { takeId: t1, start: 48000, end: 96000 }], fadeLength: 256, fadeCurve: 'equalPower' })
  const before = s
  // Punch a single pass over the second half (one take, sample 60000..84000).
  s = record(s, [file({ timelinePos: 60000, frames: 24000, file: 'C:\\rec\\punch.wav' })])
  const newest = s.takeLanes![0]!.takeIds.at(-1)!
  const comp = s.comps!.find((c) => c.id === 'comp')!
  assert.deepEqual(comp.regions.map((r) => [r.takeId, r.start, r.end]), [[t0, 0, 48000], [t1, 48000, 60000], [newest, 60000, 84000], [t1, 84000, 96000]])
  assert.equal(comp.fadeLength, 256)
  assert.equal(comp.fadeCurve, 'equalPower')
  assert.equal(s.comps!.length, 1)
  // Every change of the recording is in one batch: refusing it leaves the section as it was.
  const plan = recordingCommands(before, 48000, [{ track: 0, takes: [file({ timelinePos: 60000, frames: 24000 })] }], id)
  assert.equal(plan.commands.filter((c) => c.op === 'setComp').length, 1)
  assert.equal(plan.commands.filter((c) => c.op === 'addTakes').length, 1)
})

test('with the take list full the recording is still added as a clip and the reason is given', () => {
  let s = trackWithLane()
  s = { ...s, sources: [{ id: 'so', ref: 'C:\\x.wav', name: 'x', duration: 1, channels: 1, sampleRate: 48000 }] }
  const takes = Array.from({ length: COMP_CAPS.takes }, (_, i) => ({ id: `t${i}`, sourceId: 'so', sourceStart: 0, start: 0, length: 100 }))
  s = { ...s, takes, takeLanes: [{ id: 'lane', trackId: 'v', takeIds: takes.map((t) => t.id) }] }
  const plan = recordingCommands(s, 48000, [{ track: 0, takes: [file()] }], id)
  assert.equal(plan.clips, 1)
  assert.match(plan.problems[0]!, /already has 4096 takes/)
  assert.ok(!plan.commands.some((c) => c.op === 'addTakes'))
  const out = apply(s, { op: 'batch', label: 'Record', commands: plan.commands })
  assert.equal(out.tracks[0]!.clips!.length, 1)
  assert.equal(out.takes!.length, COMP_CAPS.takes)
})

test('punch inside a loop: every pass keeps only the punch range (model agrees with the engine contract)', () => {
  const tm = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const plan = planRecording(tm, { start: { samples: 0 }, punchIn: { samples: 12000 }, punchOut: { samples: 36000 }, loop: { start: { samples: 0 }, end: { samples: 48000 } } })
  const ranges = expectedTakes(plan.window, 3, 20000)
  assert.deepEqual(ranges, [{ cycle: 0, start: 12000, end: 36000 }, { cycle: 1, start: 12000, end: 36000 }, { cycle: 2, start: 12000, end: 20000 }])
  // A final pass stopped before the punch-in keeps nothing.
  assert.equal(expectedTakes(plan.window, 3, 6000).length, 2)
})
