import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { MidiRecordingJournal, recoverMidiJournal, midiJournalPath, validateMidiJournalContext, type MidiJournalContext, type MidiJournalRecord } from '../src/main/midiRecordingStore'
import { planMidiJournalReplay } from '../src/main/midiRecordingReplay'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { musicRenderRefusal } from '../src/shared/music/availability'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'
import { musicCommand } from '../src/renderer/src/store/musicEdits'
import { Keyring } from '../src/main/keyring'
import { sealProject, openEnvelope } from '../src/main/projectFile'

const id = 'ef'.repeat(16), domain = 'ab'.repeat(16), key = Buffer.alloc(32, 7)
const scope = { protected: true as const, domain, key: () => key }
const context = (): MidiJournalContext => ({ formatVersion: 1, projectToken: 'replay-project', projectGeneration: 4, sampleRate: 48000, outputStartSample: 1000, projectStartSample: 24000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, routes: [{ inputId: 'input-A', trackId: 'keys' }] })
const packet = (sample: number, bytes: number[], inputId = 'input-A') => ({ sample, bytes, inputId })
const records = (): Exclude<MidiJournalRecord, { type: 'begin' }>[] => [
  { type: 'packets', packets: [packet(1000, [0x90, 60, 100]), packet(25000, [0x80, 60, 20])] },
  { type: 'end', outputSample: 49000, reason: 'stop' }
]
const music = () => ({ ...emptyMusicSection(), futureMusic: { keep: true }, tracks: [{ id: 'keys', type: 'instrument', name: 'Private replay instrument', gainDb: 0, pan: 0, mute: false, solo: false, futureTrack: 7 }], midi: { formatVersion: 1, futureMidi: [1, 2], clips: [{ id: 'old', trackId: 'keys', startTick: 0, lengthTicks: 480, notes: [{ id: 'old-note', tick: 0, duration: 100, pitch: 72, channel: 0, velocity: 80 }], events: [], futureClip: true }] } })
const target = (section: unknown = music()) => ({ projectToken: 'replay-project', projectGeneration: 4, music: section })
async function fixture(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-midi-replay-'))
  try { await run(root) } finally {
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-midi-replay-'))
    await rm(resolved, { recursive: true, force: true })
  }
}
async function recovered(root: string, ctx = context(), recs = records()) {
  const j = await MidiRecordingJournal.create(root, id, scope, ctx)
  for (const record of recs) await j.append(record)
  await j.close()
  return recoverMidiJournal(root, id, scope)
}

test('verified encrypted take replays beside existing clips through one scoped undo and encrypted file reopen', async () => fixture(async root => {
  const r = await recovered(root), s = music(), before = JSON.stringify(s), raw = await readFile(midiJournalPath(root, id))
  const plan = planMidiJournalReplay(r, target(s), () => 'new-clip')
  assert.ok(plan.ok); assert.equal(plan.clips, 1); assert.equal(plan.interrupted, false)
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: s }, null)
  const original = store.getState().project
  assert.equal(musicCommand(plan.command), null)
  const changed = store.getState().project
  assert.equal(store.getState().undoLabel, 'Record MIDI')
  assert.equal(changed.arrangement, original.arrangement); assert.equal(changed.media, original.media)
  const next = applyMusicCommand(s, plan.command); assert.ok(next.ok)
  assert.equal(next.section.midi?.clips.length, 2); assert.deepEqual(next.section.midi?.clips[0], s.midi.clips[0])
  const clip = next.section.midi!.clips[1]
  assert.equal(clip.startTick, 480); assert.equal(clip.notes[0].duration, 480); assert.equal(clip.notes[0].releaseVelocity, 20)
  assert.deepEqual(next.section.futureMusic, { keep: true }); assert.deepEqual(next.section.midi?.futureMidi, [1, 2])
  assert.equal(JSON.stringify(s), before); assert.match(musicRenderRefusal(next.section)!, /MIDI playback/)
  assert.equal(store.undoScope('music'), true); assert.deepEqual(store.getState().project, original)
  store.redo(); assert.deepEqual(store.getState().project.music, changed.music)
  const ring = new Keyring(); ring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const { record } = await ring.create('project', 'isolated replay password')
    const file = path.join(root, 'project.montage.json')
    await writeFile(file, JSON.stringify(sealProject(ring.keyFor(record.id)!, record, changed)))
    const bytes = await readFile(file); assert.equal(bytes.includes(Buffer.from('Private replay instrument')), false)
    const reopened = openEnvelope(ring.keyFor(record.id)!, JSON.parse(bytes.toString()))
    assert.deepEqual(reopened, changed)
  } finally { ring.lockAll() }
  assert.deepEqual(await readFile(midiJournalPath(root, id)), raw)
}))
test('independent input drains merge stably into one track without cross-pairing identical notes', async () => fixture(async root => {
  const ctx = context(); ctx.routes.push({ inputId: 'input-B', trackId: 'keys' })
  const r = await recovered(root, ctx, [
    { type: 'packets', packets: [packet(1000, [0x90, 60, 100]), packet(25000, [0x80, 60, 20])] },
    { type: 'packets', packets: [packet(2000, [0x90, 60, 90], 'input-B'), packet(26000, [0x80, 60, 30], 'input-B')] },
    { type: 'end', outputSample: 49000, reason: 'stop' }
  ])
  const plan = planMidiJournalReplay(r, target(), () => 'merged'); assert.ok(plan.ok)
  const next = applyMusicCommand(music(), plan.command); assert.ok(next.ok)
  const notes = next.section.midi!.clips[1].notes
  assert.equal(notes.length, 2); assert.deepEqual(notes.map(n => [n.inputId, n.releaseVelocity]), [['input-A', 20], ['input-B', 30]])
}))
test('frozen punch trims a spanning note while preserving overdubs and refuses a changed punch', async () => fixture(async root => {
  const ctx = context(); ctx.punchWindow = { startSample: 30000, endSample: 40000 }
  const r = await recovered(root, ctx), s = { ...music(), punch: { enabled: true, start: 30000, end: 40000 } }
  const plan = planMidiJournalReplay(r, target(s), () => 'punched'); assert.ok(plan.ok)
  const next = applyMusicCommand(s, plan.command); assert.ok(next.ok)
  const clip = next.section.midi!.clips[1]
  assert.equal(clip.startTick, 600); assert.equal(clip.lengthTicks, 200); assert.equal(clip.notes[0].tick, 0); assert.equal(clip.notes[0].duration, 200)
  assert.deepEqual(next.section.midi!.clips[0], s.midi.clips[0])
  const changed = planMidiJournalReplay(r, target({ ...s, punch: { ...s.punch, end: 41000 } }), () => 'bad')
  assert.ok(!changed.ok); assert.match(changed.error, /punch window changed/)
}))
test('foreign generations, timing edits, future data, missing tracks, loops and colliding or duplicate replay refuse intact', async () => fixture(async root => {
  const r = await recovered(root), s = music(), before = JSON.stringify(s), raw = await readFile(midiJournalPath(root, id))
  const candidates = [
    { ...target(s), projectToken: 'foreign' }, { ...target(s), projectGeneration: 5 },
    target({ ...s, tempoMap: [{ tick: 0, bpm: 90 }] }), target({ ...s, tracks: [] }),
    target({ ...s, midi: { ...s.midi, formatVersion: 999 } }), target({ ...s, version: 999 }),
    target({ ...s, loop: { enabled: true, start: 0, end: 48000 } })
  ]
  for (const candidate of candidates) assert.equal(planMidiJournalReplay(r, candidate, () => 'unused').ok, false)
  assert.equal(planMidiJournalReplay(r, target(s), () => 'old').ok, false)
  const first = planMidiJournalReplay(r, target(s), () => 'first'); assert.ok(first.ok)
  const changed = applyMusicCommand(s, first.command); assert.ok(changed.ok)
  const duplicate = planMidiJournalReplay(r, target(changed.section), () => 'second'); assert.ok(!duplicate.ok); assert.match(duplicate.error, /already placed/)
  assert.equal(JSON.stringify(s), before); assert.deepEqual(await readFile(midiJournalPath(root, id)), raw)
}))
test('old context without generation, locked/corrupt/incomplete and multi-pass journals require explicit recovery', async () => {
  await fixture(async root => {
    const ctx = context(); delete ctx.projectGeneration
    assert.equal(planMidiJournalReplay(await recovered(root, ctx), target(), () => 'bad').ok, false)
  })
  await fixture(async root => {
    const r = await recovered(root, context(), records().slice(0, 1)), raw = await readFile(midiJournalPath(root, id))
    assert.equal(planMidiJournalReplay(r, target(), () => 'bad').ok, false)
    assert.equal(planMidiJournalReplay({ ...r, complete: true, locked: true }, target(), () => 'bad').ok, false)
    assert.equal(planMidiJournalReplay({ ...r, complete: true, problem: 'truncated' }, target(), () => 'bad').ok, false)
    assert.deepEqual(await readFile(midiJournalPath(root, id)), raw)
  })
  await fixture(async root => {
    const r = await recovered(root, context(), [records()[0], { type: 'pass', outputSample: 30000, projectSample: 0, pass: 1 }, { type: 'end', outputSample: 49000, reason: 'stop' }])
    const plan = planMidiJournalReplay(r, target(), () => 'bad'); assert.ok(!plan.ok); assert.match(plan.error, /multi-pass/)
  })
})
test('explicit interrupted end keeps closure diagnostics and interruption metadata on replayed clips', async () => fixture(async root => {
  const r = await recovered(root, context(), [{ type: 'packets', packets: [packet(1000, [0x90, 60, 100])] }, { type: 'end', outputSample: 49000, reason: 'overflow' }])
  const plan = planMidiJournalReplay(r, target(), () => 'interrupted'); assert.ok(plan.ok); assert.equal(plan.interrupted, true)
  const next = applyMusicCommand(music(), plan.command); assert.ok(next.ok)
  const clip = next.section.midi!.clips[1], metadata = clip.recording as Record<string, unknown>
  assert.equal(metadata.interrupted, true); assert.equal(metadata.endReason, 'overflow'); assert.equal(metadata.closedAtEnd, 1)
  assert.equal(metadata.journalId, id); assert.equal(clip.notes[0].closedBy, 'overflow')
}))
test('empty or fully punch-excluded capture produces no fabricated clip or id request', async () => fixture(async root => {
  const r = await recovered(root, context(), [{ type: 'end', outputSample: 1000, reason: 'stop' }])
  const plan = planMidiJournalReplay(r, target(), () => { throw new Error('must not allocate a clip') })
  assert.ok(plan.ok); assert.equal(plan.clips, 0); assert.deepEqual(plan.command.commands, [])
}))

test('generation and frozen punch fields fail closed while legacy contexts remain readable', () => {
  for (const projectGeneration of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1, null, '4']) assert.throws(() => validateMidiJournalContext({ ...context(), projectGeneration }), /generation/)
  for (const punchWindow of [null, {}, { startSample: -1, endSample: 10 }, { startSample: 10, endSample: 10 }, { startSample: 20, endSample: 10 }, { startSample: 0, endSample: Infinity }]) assert.throws(() => validateMidiJournalContext({ ...context(), punchWindow }), /punch/)
  const legacy = context(); delete legacy.projectGeneration
  assert.equal(validateMidiJournalContext(legacy), legacy)
})
test('multi-track replay refuses the whole operation when a later generated id collides', async () => fixture(async root => {
  const ctx = context(); ctx.routes.push({ inputId: 'input-B', trackId: 'drums' })
  const s = music(); s.tracks.push({ ...s.tracks[0], id: 'drums', type: 'drum' })
  const before = JSON.stringify(s)
  const r = await recovered(root, ctx, [records()[0], { type: 'packets', packets: [packet(2000, [0x99, 36, 100], 'input-B'), packet(26000, [0x89, 36, 0], 'input-B')] }, records()[1]])
  const plan = planMidiJournalReplay(r, target(s), () => 'same-id')
  assert.ok(!plan.ok); assert.match(plan.error, /existing clip id/); assert.equal(JSON.stringify(s), before)
  let nextId = 0
  const complete = planMidiJournalReplay(r, target(s), () => `track-clip-${++nextId}`)
  assert.ok(complete.ok); assert.equal(complete.clips, 2)
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: s }, null)
  assert.equal(musicCommand(complete.command), null)
  assert.equal(store.undoScope('music'), true); assert.deepEqual(store.getState().project.music, s)
}))
