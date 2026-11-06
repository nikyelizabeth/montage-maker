import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection, type MusicSource } from '../src/shared/music/model'

// DAW-C6: clip edit ops on the music model. Each op is pure: the input value is never changed, so an undo (restoring the
// previous stored value) is exact by construction. These tests check boundaries, the source offset and that the input stays unchanged.

const src: MusicSource = { id: 's1', ref: 'C:\\a\\x.wav', name: 'x.wav', duration: 2, channels: 2, sampleRate: 44100 }

function ok(raw: unknown, cmd: MusicCommand): unknown {
  const r = applyMusicCommand(raw, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
function refused(raw: unknown, cmd: MusicCommand): string {
  const r = applyMusicCommand(raw, cmd)
  assert.ok(!r.ok, 'the command should be refused')
  return r.ok ? '' : r.reason
}
const sectionOf = (raw: unknown): MusicSection => {
  const r = readMusic(raw)
  if (r.status !== 'ok') assert.fail(`music did not read as ok: ${r.status}`)
  return r.section
}
const clipsOf = (raw: unknown, trackId: string) => sectionOf(raw).tracks.find((t) => t.id === trackId)?.clips ?? []
const plain = (raw: unknown): string => JSON.stringify(raw)

/** Track t1 with one 96 000-sample clip c0 (sourceStart 0, start 0) from source s1, and a second empty audio track t2. */
function base(): unknown {
  let raw = ok(undefined, { op: 'addTrack', id: 't1', name: 'Audio 1' })
  raw = ok(raw, { op: 'addClip', trackId: 't1', source: src, clip: { id: 'c0', media: { kind: 'music', id: 's1' }, length: 96000, start: 0 } })
  return ok(raw, { op: 'addTrack', id: 't2', name: 'Audio 2' })
}

test('split at sample N gives two clips with exact boundaries', () => {
  const raw = base()
  const after = ok(raw, { op: 'splitClip', id: 'c0', at: 30000, newId: 'c1' })
  const clips = clipsOf(after, 't1')
  assert.equal(clips.length, 2)
  assert.deepEqual([clips[0]!.id, clips[0]!.start, clips[0]!.sourceStart, clips[0]!.length], ['c0', 0, 0, 30000])
  assert.deepEqual([clips[1]!.id, clips[1]!.start, clips[1]!.sourceStart, clips[1]!.length], ['c1', 30000, 30000, 66000])
  // the two parts together cover exactly the original span
  assert.equal(clips[0]!.start + clips[0]!.length, clips[1]!.start)
  assert.equal(clips[0]!.sourceStart + clips[0]!.length, clips[1]!.sourceStart)
})

test('split refuses points at or outside the clip edges and reused ids', () => {
  const raw = base()
  assert.match(refused(raw, { op: 'splitClip', id: 'c0', at: 0, newId: 'c1' }), /not inside/)
  assert.match(refused(raw, { op: 'splitClip', id: 'c0', at: 96000, newId: 'c1' }), /not inside/)
  assert.match(refused(raw, { op: 'splitClip', id: 'c0', at: 120000, newId: 'c1' }), /not inside/)
  assert.match(refused(raw, { op: 'splitClip', id: 'c0', at: 1.5, newId: 'c1' }), /out of range/)
  assert.match(refused(raw, { op: 'splitClip', id: 'c0', at: 10, newId: 'c0' }), /exists/)
})

test('split keeps the fades on the outer edges only', () => {
  let raw = base()
  raw = ok(raw, { op: 'setClipFades', id: 'c0', fadeIn: 1000, fadeOut: 2000 })
  const clips = clipsOf(ok(raw, { op: 'splitClip', id: 'c0', at: 500, newId: 'c1' }), 't1')
  assert.deepEqual([clips[0]!.fadeIn, clips[0]!.fadeOut], [500, 0])
  assert.deepEqual([clips[1]!.fadeIn, clips[1]!.fadeOut], [0, 2000])
})

test('slip changes the source offset only: timeline start and length stay the same', () => {
  const raw = base()
  const clip = clipsOf(ok(raw, { op: 'slipClip', id: 'c0', sourceStart: 5000 }), 't1')[0]!
  assert.deepEqual([clip.start, clip.length, clip.sourceStart], [0, 96000, 5000])
  assert.match(refused(raw, { op: 'slipClip', id: 'c0', sourceStart: -1 }), /out of range/)
  assert.match(refused(raw, { op: 'slipClip', id: 'nope', sourceStart: 1 }), /no such clip/)
})

test('duplicate copies the clip to a new id and position, on the same or another track', () => {
  const raw = base()
  const same = clipsOf(ok(raw, { op: 'duplicateClip', id: 'c0', newId: 'c1', start: 96000 }), 't1')
  assert.deepEqual(same.map((c) => [c.id, c.start, c.length]), [['c0', 0, 96000], ['c1', 96000, 96000]])
  const other = ok(raw, { op: 'duplicateClip', id: 'c0', newId: 'c1', start: 0, trackId: 't2' })
  assert.deepEqual(clipsOf(other, 't2').map((c) => c.id), ['c1'])
  assert.match(refused(raw, { op: 'duplicateClip', id: 'c0', newId: 'c0', start: 0 }), /exists/)
})

test('clip gain and fades are stored as data and refused when out of range', () => {
  const raw = base()
  const g = clipsOf(ok(raw, { op: 'setClipGain', id: 'c0', gainDb: -6 }), 't1')[0]!
  assert.equal(g.gainDb, -6)
  assert.match(refused(raw, { op: 'setClipGain', id: 'c0', gainDb: 100 }), /out of range/)
  const f = clipsOf(ok(raw, { op: 'setClipFades', id: 'c0', fadeIn: 480, fadeOut: 960 }), 't1')[0]!
  assert.deepEqual([f.fadeIn, f.fadeOut], [480, 960])
  assert.match(refused(raw, { op: 'setClipFades', id: 'c0', fadeIn: 60000, fadeOut: 60000 }), /longer than the clip/)
})

test('every op leaves its input unchanged, so restoring the previous value is an exact undo', () => {
  const raw = base()
  const before = plain(raw)
  const cmds: MusicCommand[] = [
    { op: 'splitClip', id: 'c0', at: 40000, newId: 'c1' },
    { op: 'slipClip', id: 'c0', sourceStart: 700 },
    { op: 'duplicateClip', id: 'c0', newId: 'c1', start: 96000, trackId: 't2' },
    { op: 'setClipGain', id: 'c0', gainDb: 3 },
    { op: 'setClipFades', id: 'c0', fadeIn: 10, fadeOut: 20 },
    { op: 'batch', label: 'Split and gain', commands: [{ op: 'splitClip', id: 'c0', at: 1000, newId: 'c1' }, { op: 'setClipGain', id: 'c1', gainDb: -2 }] }
  ]
  for (const cmd of cmds) {
    const after = ok(raw, cmd)
    assert.notEqual(plain(after), before, `${cmd.op} should change the value`)
    assert.equal(plain(raw), before, `${cmd.op} must not change its input`)
    // "undo" = the previous stored value, which is still exactly the original
    assert.deepEqual(JSON.parse(before), JSON.parse(plain(raw)))
  }
})

test('a batch is one step: all parts apply, and one refusal refuses the whole batch', () => {
  const raw = base()
  const after = ok(raw, { op: 'batch', label: 'Split and gain', commands: [{ op: 'splitClip', id: 'c0', at: 30000, newId: 'c1' }, { op: 'setClipGain', id: 'c1', gainDb: -4 }] })
  const clips = clipsOf(after, 't1')
  assert.deepEqual(clips.map((c) => [c.id, c.gainDb]), [['c0', 0], ['c1', -4]])
  assert.match(
    refused(raw, { op: 'batch', label: 'bad', commands: [{ op: 'splitClip', id: 'c0', at: 30000, newId: 'c1' }, { op: 'setClipGain', id: 'missing', gainDb: 0 }] }),
    /no such clip/
  )
  assert.match(refused(raw, { op: 'batch', label: 'nest', commands: [{ op: 'batch', label: 'x', commands: [] }] }), /do not nest/)
})
