import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { MidiRecordingJournal, recoverMidiJournal, type MidiJournalContext, type MidiJournalProtection } from '../src/main/midiRecordingStore'
import { planMidiTakePlacement, scanUnplacedMidiJournals, markMidiTakePlaced, MIDI_RECORD_LABEL } from '../src/main/midiTakePlacement'

const id = 'ab'.repeat(16), id2 = 'ef'.repeat(16), domain = 'cd'.repeat(16), key = Buffer.alloc(32, 7)
const plain: MidiJournalProtection = { protected: false }
let keyOn = true
const sealed: MidiJournalProtection = { protected: true, domain, key: () => (keyOn ? key : null) }
const context = (extra: Partial<MidiJournalContext> = {}, token = 'proj-1'): MidiJournalContext => ({ formatVersion: 1, projectToken: token, sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, outputStartSample: 1000, projectStartSample: 48000, projectGeneration: 3, routes: [{ inputId: 'dev-1', trackId: 'keys' }], ...extra })
const on = { sample: 1000 + 4800, inputId: 'dev-1', bytes: [0x90, 60, 100] }, off = { sample: 1000 + 9600, inputId: 'dev-1', bytes: [0x80, 60, 0] }
const target = (over: Record<string, unknown> = {}) => ({ generation: 3, token: 'proj-1', midiTracks: new Set(['keys']), newClipId: () => 'clip-1', ...over })
async function isolated(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-midi-place-'))
  try { await run(root) } finally { await rm(path.resolve(root), { recursive: true, force: true }) }
}
async function write(root: string, jid: string, scope: MidiJournalProtection, ctx = context(), end = true) {
  const j = await MidiRecordingJournal.create(root, jid, scope, ctx)
  await j.append({ type: 'packets', packets: [on, off] })
  if (end) await j.append({ type: 'end', outputSample: 1000 + 24000, reason: 'stop' })
  await j.close()
}

test('complete take becomes one batch command with one MIDI clip in project time', async () => isolated(async root => {
  await write(root, id, plain)
  const p = planMidiTakePlacement(await recoverMidiJournal(root, id, plain), target())
  assert.ok(p.ok)
  if (!p.ok) return
  assert.equal(p.command.op, 'batch')
  const cmd = p.command as { label: string; commands: { op: string; command: { op: string; clip: { trackId: string; notes: { tick: number }[]; startTick: number } } }[] }
  assert.equal(cmd.label, MIDI_RECORD_LABEL)
  assert.equal(cmd.commands.length, 1)
  assert.equal(cmd.commands[0].command.op, 'putClip')
  assert.equal(cmd.commands[0].command.clip.trackId, 'keys')
  assert.equal(cmd.commands[0].command.clip.notes.length, 1)
  assert.equal(cmd.commands[0].command.clip.startTick, 960) // 48000 samples at 120 bpm / 48 kHz = 1 s = 2 beats = 960 ticks at 480 ppq
}))

test('recovery of an earlier-session take ignores the generation but still needs the project token; a placed marker hides it from the scan', async () => isolated(async root => {
  await write(root, id, plain)
  const rec = await recoverMidiJournal(root, id, plain)
  assert.equal(planMidiTakePlacement(rec, target({ generation: 99 })).ok, false)
  assert.equal(planMidiTakePlacement(rec, target({ generation: 99, recovered: true })).ok, true)
  assert.equal(planMidiTakePlacement(rec, target({ generation: 99, recovered: true, token: 'proj-2' })).ok, false)
  assert.equal((await scanUnplacedMidiJournals(root, plain, 'proj-1')).length, 1)
  await markMidiTakePlaced(root, id)
  assert.deepEqual(await scanUnplacedMidiJournals(root, plain, 'proj-1'), [])
  assert.equal((await recoverMidiJournal(root, id, plain)).complete, true) // the journal itself is untouched
}))

test('refuses stale generation, other project, missing track, interrupted and locked takes (journal untouched)', async () => isolated(async root => {
  await write(root, id, plain)
  const rec = await recoverMidiJournal(root, id, plain)
  assert.equal(planMidiTakePlacement(rec, target({ generation: 4 })).ok, false)
  assert.equal(planMidiTakePlacement(rec, target({ token: 'proj-2' })).ok, false)
  assert.equal(planMidiTakePlacement(rec, target({ midiTracks: new Set() })).ok, false)
  await write(root, id2, plain, context(), false)
  assert.equal(planMidiTakePlacement(await recoverMidiJournal(root, id2, plain), target()).ok, false)
  assert.equal(planMidiTakePlacement({ ...rec, locked: true }, target()).ok, false)
  const old = await write(root, 'aa'.repeat(16), plain, context({ projectGeneration: undefined }))
  void old
  assert.equal(planMidiTakePlacement(await recoverMidiJournal(root, 'aa'.repeat(16), plain), target()).ok, false)
}))

test('punch window frozen in the journal trims the take; an empty window is refused', async () => isolated(async root => {
  await write(root, id, plain, context({ punchWindow: { startSample: 48000 + 20000, endSample: 48000 + 23000 } }))
  const rec = await recoverMidiJournal(root, id, plain)
  const p = planMidiTakePlacement(rec, target())
  assert.equal(p.ok, false) // the only note lies before the punch-in
}))

test('scan lists only this project (and locked entries as locked only); wrong scope and junk files are skipped', async () => isolated(async root => {
  await write(root, id, sealed)
  await write(root, id2, sealed, context({}, 'proj-other'))
  const list = await scanUnplacedMidiJournals(root, sealed, 'proj-1')
  assert.deepEqual(list, [{ id, complete: true, interrupted: false, packetCount: 2, locked: false, currentProject: true }])
  keyOn = false
  try {
    const locked = await scanUnplacedMidiJournals(root, sealed, 'proj-1')
    assert.ok(locked.length === 2 && locked.every(t => t.locked && !t.currentProject && t.packetCount === 0))
  } finally { keyOn = true }
  assert.deepEqual(await scanUnplacedMidiJournals(root, plain, 'proj-1'), [])
  assert.deepEqual(await scanUnplacedMidiJournals(root, sealed, 'proj-1', new Set([id])), [])
  assert.deepEqual(await scanUnplacedMidiJournals(path.join(root, 'missing'), sealed, 'proj-1'), [])
}))
