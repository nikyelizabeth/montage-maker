import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { recordingCommands, type RecordedFile } from '../src/shared/music/recordedTakes'

let n = 0
const id = (): string => `id${++n}`
const file = (over: Partial<RecordedFile> = {}): RecordedFile => ({ file: 'C:\\rec\\a.wav', timelinePos: 48000, frames: 96000, channels: 2, sampleRate: 48000, cycle: 0, ...over })

function run(section: MusicSection, cmds: ReturnType<typeof recordingCommands>): MusicSection {
  const r = applyMusicCommand(section, { op: 'batch', label: 'Record', commands: cmds.commands })
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}

test('input compensation moves the take earlier; null/zero/invalid means no shift', () => {
  for (const c of [null, undefined, 0, -5, 1.5, NaN]) {
    const p = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id, c)
    assert.equal(run(emptyMusicSection(), p).tracks[0]!.clips![0]!.start, 48000, String(c))
  }
  const c = run(emptyMusicSection(), recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id, 1440)).tracks[0]!.clips![0]!
  assert.equal(c.start, 46560); assert.equal(c.sourceStart, 0); assert.equal(c.length, 96000)
})

test('compensation past sample 0 anchors at 0 and skips the lead-in of the source (never negative, never moves audio)', () => {
  const s = run(emptyMusicSection(), recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ timelinePos: 1000 })] }], id, 1440)).tracks[0]!.clips![0]!
  assert.equal(s.start, 0); assert.equal(s.sourceStart, 440); assert.equal(s.length, 96000 - 440)
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ timelinePos: 0, frames: 1000 })] }], id, 1440)
  assert.equal(plan.clips, 0); assert.equal(plan.commands.length, 0); assert.match(plan.problems[0]!, /shorter than the input latency/)
})

test('one pass: a track is added and one clip lands at the take position (a single undo step)', () => {
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id)
  assert.deepEqual(plan.problems, [])
  assert.equal(plan.clips, 1)
  const s = run(emptyMusicSection(), plan)
  assert.equal(s.tracks.length, 1)
  assert.equal(s.tracks[0]!.name, 'Audio 1')
  const c = s.tracks[0]!.clips![0]!
  assert.equal(c.start, 48000)
  assert.equal(c.length, 96000)
  assert.equal(s.sources!.length, 1)
  assert.equal(s.sources![0]!.ref, 'C:\\rec\\a.wav')
  assert.equal(s.sources![0]!.duration, 2)
  assert.equal(s.takes, undefined, 'a single pass needs no take lane')
})

test('inputs map to the existing audio tracks in order, extra inputs add tracks; existing clips are untouched (overdub)', () => {
  let s = emptyMusicSection()
  for (const t of ['a1', 'a2']) {
    const r = applyMusicCommand(s, { op: 'addTrack', id: t, name: t })
    assert.ok(r.ok)
    s = r.section
  }
  const old = applyMusicCommand(s, { op: 'addClip', trackId: 'a1', source: { id: 'so', ref: 'C:\\old.wav', name: 'old', duration: 4, channels: 2, sampleRate: 48000 }, clip: { id: 'oldclip', media: { kind: 'music', id: 'so' }, length: 192000, start: 0 } })
  assert.ok(old.ok)
  s = old.section
  const plan = recordingCommands(s, 48000, [{ track: 2, takes: [file({ file: 'C:\\rec\\c.wav' })] }, { track: 0, takes: [file()] }, { track: 1, takes: [file({ file: 'C:\\rec\\b.wav' })] }], id)
  const out = run(s, plan)
  assert.equal(out.tracks.length, 3)
  assert.equal(out.tracks[0]!.clips!.length, 2, 'the new clip sits beside the old one')
  assert.ok(out.tracks[0]!.clips!.some((c) => c.id === 'oldclip'))
  assert.equal(out.tracks[1]!.clips!.length, 1)
  assert.equal(out.tracks[2]!.clips!.length, 1)
  assert.equal(out.tracks[2]!.name, 'Audio 3')
})

test('loop recording: every pass is a take in one lane, the newest pass is the clip on the timeline', () => {
  const passes = [0, 1, 2].map((cycle) => file({ file: `C:\\rec\\p${cycle}.wav`, cycle, timelinePos: 24000, frames: 48000 }))
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: passes }], id)
  const s = run(emptyMusicSection(), plan)
  assert.equal(s.tracks[0]!.clips!.length, 1)
  const clip = s.tracks[0]!.clips![0]!
  const src = s.sources!.find((x) => x.id === clip.media.id)!
  assert.equal(src.ref, 'C:\\rec\\p2.wav', 'the newest pass plays')
  assert.equal(s.sources!.length, 3, 'all passes stay as sources')
  assert.equal(s.takes!.length, 3)
  assert.equal(s.takeLanes!.length, 1)
  assert.equal(s.takeLanes![0]!.takeIds.length, 3)
})

test('a device rate that differs from the project, or a start before 0, adds nothing and says why', () => {
  const a = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ sampleRate: 44100 })] }], id)
  assert.equal(a.commands.length, 0)
  assert.match(a.problems[0]!, /44100 Hz.*48000 Hz/)
  const b = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ timelinePos: -5 })] }], id)
  assert.equal(b.commands.length, 0)
  assert.match(b.problems[0]!, /before the beginning/)
  const c = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ frames: 0 })] }], id)
  assert.equal(c.commands.length, 0)
  assert.deepEqual(c.problems, [])
})

test('the batch is atomic: one bad command refuses the whole recording and the section is unchanged', () => {
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id)
  const dup = [...plan.commands, ...plan.commands.slice(1)] // the same clip id twice
  const before = emptyMusicSection()
  const r = applyMusicCommand(before, { op: 'batch', label: 'Record', commands: dup })
  assert.equal(r.ok, false)
  assert.equal(before.tracks.length, 0)
})
