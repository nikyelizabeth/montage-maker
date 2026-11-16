import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { newInsert } from '../src/shared/audioInserts'
import {
  abActive, abToggleCommand, captureMix, MIX_SNAPSHOT_CAPS, mixDiff, mixSnapshotStoreProblem, mixSnapshotsUnreadable, readMixSnapshots,
  recallSnapshotCommand, removeSnapshotCommand, renameSnapshotCommand, saveSnapshotCommand, snapshotDiff, stripAbToggleCommand,
  updateSnapshotCommand, type StoreResult
} from '../src/shared/music/mixerSnapshot'

const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const run = (s: MusicSection, r: StoreResult): MusicSection => {
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return must(s, (r as { command: MusicCommand }).command)
}
const tr = (s: MusicSection, id: string) => s.tracks.find((t) => t.id === id)!

/** Drums, Bass, Vox and an aux return "Verb"; Vox sends to Verb. */
function base(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'dr', name: 'Drums' })
  s = must(s, { op: 'addTrack', id: 'bs', name: 'Bass' })
  s = must(s, { op: 'addTrack', id: 'vx', name: 'Vox' })
  s = must(s, { op: 'addTrack', id: 'vb', name: 'Verb', type: 'aux' })
  s = must(s, { op: 'setSend', trackId: 'vx', send: { id: 's1', to: 'vb', level: -12, post: true } })
  return s
}

/** The mix "after": faders, pan, mute, polarity, trim, a send level, an insert and the master fader all moved. */
function edited(s: MusicSection): MusicSection {
  s = must(s, { op: 'setTrack', id: 'dr', gainDb: -4.5, pan: -0.3, invert: true })
  s = must(s, { op: 'setTrack', id: 'bs', mute: true, inputTrimDb: 3 })
  s = must(s, { op: 'setSend', trackId: 'vx', send: { id: 's1', to: 'vb', level: -6, post: false } })
  s = must(s, { op: 'setInserts', target: 'vx', inserts: [newInsert('i1', 'compressor')] })
  s = must(s, { op: 'setMaster', gainDb: -2 })
  return s
}

test('save + recall: the mix returns exactly, in one undo step, and the snapshot list is unchanged', () => {
  const s0 = run(base(), saveSnapshotCommand(base(), 'm1', '  Rough mix ', '2026-11-15T10:00:00Z'))
  assert.equal(readMixSnapshots(s0).list[0].name, 'Rough mix')
  const s1 = edited(s0)
  assert.notDeepEqual(captureMix(s1), captureMix(s0))
  const r = recallSnapshotCommand(s1, 'm1')
  assert.equal(r.ok, true)
  const cmd = (r as { command: MusicCommand }).command
  assert.equal(cmd.op, 'batch')
  assert.equal(commandLabel(cmd), 'Recall mix "Rough mix"')
  const s2 = must(s1, cmd)
  assert.deepEqual(captureMix(s2), captureMix(s0))
  assert.deepEqual(readMixSnapshots(s2), readMixSnapshots(s1))
  // pure: undo restores the section held before the step; the input section was not changed
  assert.equal(tr(s1, 'dr').gainDb, -4.5)
  // recalling again changes nothing
  const again = recallSnapshotCommand(s2, 'm1')
  assert.equal(again.ok, false)
  assert.match((again as { reason: string }).reason, /already matches/)
})

test('diff lists every field recall changes, in strip order', () => {
  const s0 = run(base(), saveSnapshotCommand(base(), 'm1', 'A'))
  const s1 = edited(s0)
  const d = snapshotDiff(s1, 'm1')!
  const rows = d.map((c) => `${c.name}|${c.field}|${c.from}|${c.to}`)
  assert.deepEqual(rows, [
    'Drums|Fader|-4.5 dB|0.0 dB',
    'Drums|Pan|30L|C',
    'Drums|Polarity|inverted|normal',
    'Bass|Mute|on|off',
    'Bass|Input trim|+3.0 dB|0.0 dB',
    'Vox|Send to Verb|-6.0 dB pre|-12.0 dB post',
    'Vox|Inserts|compressor|none',
    'Master|Fader|-2.0 dB|0.0 dB'
  ])
  assert.deepEqual(snapshotDiff(s0, 'm1'), [])
  assert.equal(snapshotDiff(s0, 'gone'), null)
})

test('strips added after the snapshot are left alone; removed strips are skipped', () => {
  const s0 = run(base(), saveSnapshotCommand(base(), 'm1', 'A'))
  let s1 = must(s0, { op: 'addTrack', id: 'gt', name: 'Guitar' })
  s1 = must(s1, { op: 'setTrack', id: 'gt', gainDb: -9 })
  s1 = must(s1, { op: 'removeTrack', id: 'bs' })
  s1 = must(s1, { op: 'setTrack', id: 'dr', gainDb: 2 })
  const d = snapshotDiff(s1, 'm1')!.map((c) => `${c.name}|${c.field}|${c.to}`)
  assert.ok(d.includes('Guitar|Strip|not in snapshot'))
  assert.ok(d.includes('bs|Strip|skipped'))
  const s2 = run(s1, recallSnapshotCommand(s1, 'm1'))
  assert.equal(tr(s2, 'gt').gainDb, -9)
  assert.equal(tr(s2, 'dr').gainDb, 0)
})

test('locked strips are skipped and reported; a send whose return is gone skips only that strip', () => {
  const s0 = run(base(), saveSnapshotCommand(base(), 'm1', 'A'))
  let s1 = edited(s0)
  s1 = must(s1, { op: 'setTrack', id: 'dr', locked: true })
  const r = recallSnapshotCommand(s1, 'm1')
  assert.equal(r.ok, true)
  assert.deepEqual((r as { skipped: unknown[] }).skipped, [{ id: 'dr', name: 'Drums', reason: 'locked' }])
  const s2 = must(s1, (r as { command: MusicCommand }).command)
  assert.equal(tr(s2, 'dr').gainDb, -4.5)
  assert.equal(tr(s2, 'bs').mute, false)
  // a snapshot whose send points at a return that was removed and re-added as a plain track
  let s3 = must(s0, { op: 'removeTrack', id: 'vb' })
  s3 = must(s3, { op: 'addTrack', id: 'vb', name: 'Not a return' })
  s3 = must(s3, { op: 'setTrack', id: 'dr', gainDb: 5 })
  const r3 = recallSnapshotCommand(s3, 'm1')
  assert.equal(r3.ok, true)
  assert.equal((r3 as { skipped: Array<{ id: string }> }).skipped[0].id, 'vx')
  const s4 = must(s3, (r3 as { command: MusicCommand }).command)
  assert.equal(tr(s4, 'dr').gainDb, 0)
})

test('whole-mix A/B: first switch keeps the mix, then toggles between the two mixes; each switch is one step', () => {
  const s0 = base()
  assert.equal(abActive(s0), 'a')
  const s1 = run(s0, abToggleCommand(s0)) // B starts as a copy of A
  assert.equal(abActive(s1), 'b')
  assert.deepEqual(captureMix(s1), captureMix(s0))
  const s2 = edited(s1) // mix B
  const r = abToggleCommand(s2)
  assert.equal(commandLabel((r as { command: MusicCommand }).command), 'Switch to mix A')
  const s3 = run(s2, r)
  assert.equal(abActive(s3), 'a')
  assert.deepEqual(captureMix(s3), captureMix(s0))
  const s4 = run(s3, abToggleCommand(s3))
  assert.equal(abActive(s4), 'b')
  assert.deepEqual(captureMix(s4), captureMix(s2))
})

test('per-strip A/B touches only that strip', () => {
  const s0 = base()
  const s1 = run(s0, stripAbToggleCommand(s0, 'vx'))
  assert.equal(abActive(s1, 'vx'), 'b')
  assert.equal(abActive(s1), 'a')
  let s2 = must(s1, { op: 'setInserts', target: 'vx', inserts: [newInsert('i1', 'eq')] })
  s2 = must(s2, { op: 'setTrack', id: 'vx', gainDb: -3 })
  s2 = must(s2, { op: 'setTrack', id: 'dr', gainDb: -8 })
  const s3 = run(s2, stripAbToggleCommand(s2, 'vx'))
  assert.equal(tr(s3, 'vx').gainDb, 0)
  assert.equal(tr(s3, 'vx').inserts?.length ?? 0, 0)
  assert.equal(tr(s3, 'dr').gainDb, -8)
  const s4 = run(s3, stripAbToggleCommand(s3, 'vx'))
  assert.equal(tr(s4, 'vx').gainDb, -3)
  assert.equal(tr(s4, 'vx').inserts?.[0].type, 'eq')
  const locked = must(s4, { op: 'setTrack', id: 'vx', locked: true })
  assert.match((stripAbToggleCommand(locked, 'vx') as { reason: string }).reason, /locked/)
  assert.match((stripAbToggleCommand(s4, 'nope') as { reason: string }).reason, /gone/)
})

test('rename, update, remove; caps and names refused; removing the last snapshot removes the key', () => {
  let s = run(base(), saveSnapshotCommand(base(), 'm1', 'A'))
  s = run(s, renameSnapshotCommand(s, 'm1', 'Vocal up'))
  assert.equal(readMixSnapshots(s).list[0].name, 'Vocal up')
  assert.equal(renameSnapshotCommand(s, 'm1', '   ').ok, false)
  assert.equal(saveSnapshotCommand(s, 'm2', 'x'.repeat(MIX_SNAPSHOT_CAPS.name + 1)).ok, false)
  assert.equal(saveSnapshotCommand(s, 'm1', 'dup').ok, false)
  const s1 = must(s, { op: 'setTrack', id: 'dr', gainDb: -1 })
  const s2 = run(s1, updateSnapshotCommand(s1, 'm1'))
  assert.deepEqual(snapshotDiff(s2, 'm1'), [])
  const s3 = run(s2, removeSnapshotCommand(s2, 'm1'))
  assert.equal((s3 as Record<string, unknown>).mixSnapshots, undefined)
  let full = base()
  for (let i = 0; i < MIX_SNAPSHOT_CAPS.snapshots; i++) full = run(full, saveSnapshotCommand(full, `m${i}`, `M${i}`))
  assert.match((saveSnapshotCommand(full, 'x', 'X') as { reason: string }).reason, /at most/)
})

test('setMixSnapshots validates; a store from another version is kept unchanged and read-only', () => {
  const s = base()
  const bad = applyMusicCommand(s, { op: 'setMixSnapshots', store: { v: 1, list: [{ id: 'a', name: 'A', mix: { tracks: { dr: { gainDb: 'x' } }, master: { gainDb: 0 } } }] } })
  assert.equal(bad.ok, false)
  assert.equal(mixSnapshotStoreProblem({ v: 1, list: [], ab: { active: 'c' } }), 'A/B slots are invalid')
  const newer = { v: 2, list: [{ id: 'z', future: true }] }
  const s1 = { ...s, mixSnapshots: newer } as MusicSection
  assert.equal(mixSnapshotsUnreadable(s1), true)
  assert.deepEqual(readMixSnapshots(s1).list, [])
  assert.match((saveSnapshotCommand(s1, 'm1', 'A') as { reason: string }).reason, /another version/)
  // other edits keep the unreadable store exactly
  const s2 = must(s1, { op: 'setTrack', id: 'dr', gainDb: -1 })
  assert.deepEqual((s2 as Record<string, unknown>).mixSnapshots, newer)
})

test('VCA levels are part of the mix; diff and recall cover them', () => {
  let s = must(base(), { op: 'setVcas', vcas: [{ id: 'v1', name: 'Band', gainDb: 0, mute: false, solo: false, members: ['dr', 'bs'] }] })
  s = run(s, saveSnapshotCommand(s, 'm1', 'A'))
  const s1 = must(s, { op: 'setVcas', vcas: [{ id: 'v1', name: 'Band', gainDb: -6, mute: true, solo: false, members: ['dr', 'bs'] }] })
  assert.deepEqual(mixDiff(s1, captureMix(s1), readMixSnapshots(s1).list[0].mix).map((c) => `${c.name}|${c.field}|${c.to}`), ['Band|VCA level|0.0 dB', 'Band|VCA mute|off'])
  const s2 = run(s1, recallSnapshotCommand(s1, 'm1'))
  assert.deepEqual(captureMix(s2), captureMix(s))
})
