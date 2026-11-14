import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  allMusicDispatchOps,
  musicDispatchOpsUnique,
  musicOpFamily,
  runMusicBatchCommands,
  wrapAutomationRunResult,
  MUSIC_OP_AUTOMATION,
  MUSIC_OP_CLIP,
  MUSIC_OP_COMP,
  MUSIC_OP_DRUM,
  MUSIC_OP_MIDI,
  MUSIC_OP_ROUTING,
  MUSIC_OP_TRACK,
  MUSIC_OP_TRANSPORT,
} from '../src/shared/music/musicModelComplexityHelpers'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'

const must = (r: ReturnType<typeof applyMusicCommand>): MusicSection => {
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

test('dispatch ops are unique and cover every known family member', () => {
  assert.equal(musicDispatchOpsUnique(), true)
  const ops = allMusicDispatchOps()
  assert.ok(ops.includes('batch'))
  assert.ok(ops.includes('setInstrumentOutput'))
  assert.ok(ops.includes('setPluginSlots'))
  assert.ok(ops.includes('setClipStretch'))
  for (const op of [
    ...MUSIC_OP_MIDI,
    ...MUSIC_OP_DRUM,
    ...MUSIC_OP_TRACK,
    ...MUSIC_OP_ROUTING,
    ...MUSIC_OP_TRANSPORT,
    ...MUSIC_OP_CLIP,
    ...MUSIC_OP_COMP,
    ...MUSIC_OP_AUTOMATION,
  ]) {
    assert.notEqual(musicOpFamily(op), null, op)
  }
  assert.equal(musicOpFamily('not-a-real-op'), null)
})

test('musicOpFamily maps one sample op per family', () => {
  assert.equal(musicOpFamily('midi'), 'midi')
  assert.equal(musicOpFamily('addDrumPattern'), 'drum')
  assert.equal(musicOpFamily('addTrack'), 'track')
  assert.equal(musicOpFamily('setSend'), 'routing')
  assert.equal(musicOpFamily('setInstrumentOutput'), 'instrumentOutput')
  assert.equal(musicOpFamily('setMaster'), 'transport')
  assert.equal(musicOpFamily('setPluginSlots'), 'pluginSlots')
  assert.equal(musicOpFamily('addClip'), 'clip')
  assert.equal(musicOpFamily('setClipStretch'), 'clipStretch')
  assert.equal(musicOpFamily('setComp'), 'comp')
  assert.equal(musicOpFamily('automationAddPoint'), 'automation')
  assert.equal(musicOpFamily('batch'), 'batch')
})

test('wrapAutomationRunResult keeps sections and wraps refusal strings', () => {
  const section = emptyMusicSection()
  assert.equal(wrapAutomationRunResult(section, (r) => ({ ok: false, reason: r })), section)
  assert.deepEqual(wrapAutomationRunResult('curve missing', (r) => ({ ok: false, reason: r })), {
    ok: false,
    reason: 'curve missing',
  })
})

test('runMusicBatchCommands refuses nested batches with the historical reason', () => {
  type S = { tracks: unknown[] }
  type R = { ok: false; reason: string }
  const start: S = { tracks: [] }
  const out = runMusicBatchCommands<S, { op: string }, R>(
    start,
    [{ op: 'batch' }],
    (s) => s,
    (r): r is S => typeof r === 'object' && r !== null && 'tracks' in r,
    (reason) => ({ ok: false, reason })
  )
  assert.deepEqual(out, { ok: false, reason: 'batches do not nest' })
})

test('runMusicBatchCommands stops on the first refusal and otherwise folds left', () => {
  type S = { n: number; tracks: unknown[] }
  type R = { ok: false; reason: string }
  const start: S = { n: 0, tracks: [] }
  const ok = runMusicBatchCommands<S, { op: string; d: number }, R>(
    start,
    [
      { op: 'inc', d: 2 },
      { op: 'inc', d: 3 },
    ],
    (s, c) => ({ ...s, n: s.n + c.d }),
    (r): r is S => typeof r === 'object' && r !== null && 'tracks' in r,
    (reason) => ({ ok: false, reason })
  )
  assert.deepEqual(ok, { n: 5, tracks: [] })

  const refused = runMusicBatchCommands<S, { op: string }, R>(
    start,
    [{ op: 'a' }, { op: 'b' }],
    (s, c) => (c.op === 'b' ? { ok: false, reason: 'nope' } : s),
    (r): r is S => typeof r === 'object' && r !== null && 'tracks' in r,
    (reason) => ({ ok: false, reason })
  )
  assert.deepEqual(refused, { ok: false, reason: 'nope' })
})

test('applyMusicCommand still routes one command per family (behaviour smoke)', () => {
  let s = must(applyMusicCommand(undefined, { op: 'addTrack', id: 't1', name: 'A' }))
  s = must(applyMusicCommand(s, { op: 'addMidiTrack', id: 'm1', name: 'Keys' }))
  s = must(applyMusicCommand(s, { op: 'addDrumPattern', id: 'p1', length: 16, stepTicks: 120 }))
  s = must(applyMusicCommand(s, { op: 'setMaster', gainDb: -3 }))
  s = must(
    applyMusicCommand(s, {
      op: 'batch',
      label: 'two',
      commands: [
        { op: 'renameTrack', id: 't1', name: 'Lead' },
        { op: 'setTrack', id: 't1', mute: true },
      ],
    })
  )
  assert.equal(s.tracks.find((t) => t.id === 't1')?.name, 'Lead')
  assert.equal(s.tracks.find((t) => t.id === 't1')?.mute, true)
  assert.equal(s.master.gainDb, -3)
  assert.equal(s.drumPatterns?.length, 1)

  const nested = applyMusicCommand(s, {
    op: 'batch',
    label: 'bad',
    commands: [{ op: 'batch', label: 'inner', commands: [] }],
  } as MusicCommand)
  assert.equal(nested.ok, false)
  if (!nested.ok) assert.match(nested.reason, /batches do not nest/)
})
