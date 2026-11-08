import assert from 'node:assert/strict'
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { Keyring } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, sealProject } from '../src/main/projectFile'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { serializeGraph } from '../src/shared/audioGraph'
import { NOTE_MAX, applyMusicCommand, commandLabel, emptyMusicSection, readMusic, sanitiseNote, type MusicCommand, type MusicSection } from '../src/shared/music/model'

const CANARY = 'NOTE-CANARY-7f3a'
const base = (): MusicSection => ({
  ...emptyMusicSection(),
  tracks: [{ id: 't1', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }]
})

test('MX-1b2 note: sanitised (control characters, line breaks, 500 cap), empty removes it, unknown fields kept', () => {
  assert.equal(sanitiseNote(`  a\u0000b\u0007c\r\nd\te  `), 'abc d e')
  assert.equal(sanitiseNote('x'.repeat(600)).length, NOTE_MAX)
  assert.equal(sanitiseNote(42), '')
  const s = { ...base(), tracks: [{ ...base().tracks[0], futureField: 1 }] }
  const a = applyMusicCommand(s, { op: 'setTrack', id: 't1', note: `${CANARY}\u0000${'y'.repeat(700)}` })
  assert.ok(a.ok)
  if (!a.ok) return
  const note = a.section.tracks[0].note ?? ''
  assert.equal(note.length, NOTE_MAX)
  assert.ok(note.startsWith(CANARY) && !note.includes('\u0000'))
  assert.equal(a.section.tracks[0].futureField, 1)
  const cleared = applyMusicCommand(a.section, { op: 'setTrack', id: 't1', note: '   ' })
  assert.ok(cleared.ok)
  if (cleared.ok) assert.equal('note' in cleared.section.tracks[0], false)
})

test('MX-1b2 note: a hand-edited bad note is cleaned or dropped on load, the section still opens, nothing echoes the text', () => {
  const a = applyMusicCommand(base(), { op: 'setTrack', id: 't1', note: 'fine' })
  assert.ok(a.ok)
  if (!a.ok) return
  const raw = JSON.parse(JSON.stringify(a.section))
  raw.tracks[0].note = `${CANARY}\u0001${'z'.repeat(900)}`
  const r = readMusic(raw)
  assert.equal(r.status, 'ok')
  if (r.status === 'ok') assert.ok((r.section.tracks[0].note ?? '').length <= NOTE_MAX && !(r.section.tracks[0].note ?? '').includes('\u0001'))
  raw.tracks[0].note = 12345
  const dropped = readMusic(raw)
  assert.equal(dropped.status, 'ok')
  if (dropped.status === 'ok') assert.equal('note' in dropped.section.tracks[0], false)
  // locked strips may still have their note edited (notes are not mix edits)
  const locked = applyMusicCommand(a.section, { op: 'setTrack', id: 't1', locked: true })
  assert.ok(locked.ok)
  if (locked.ok) assert.equal(applyMusicCommand(locked.section, { op: 'setTrack', id: 't1', note: 'edited' }).ok, true)
  // undo/history label and refusals never carry the note
  const cmd: MusicCommand = { op: 'setTrack', id: 't1', note: CANARY }
  assert.equal(commandLabel(cmd).includes(CANARY), false)
  const refused = applyMusicCommand(base(), { op: 'setTrack', id: 'nope', note: CANARY })
  assert.equal(refused.ok, false)
  if (!refused.ok) assert.equal(refused.reason.includes(CANARY), false)
})

test('MX-1b2 note: a protected project does not hold the note as plaintext in the file, the autosave or a backup; the audio graph never carries it', async () => {
  const withNote = applyMusicCommand(base(), { op: 'setTrack', id: 't1', note: CANARY })
  assert.ok(withNote.ok)
  if (!withNote.ok) return
  const project = { version: 3, name: 'p', music: withNote.section }
  const ring = new Keyring()
  ring.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await ring.create('project', 'project pass 01', { recovery: true })
  const key = ring.keyFor(record.id)!
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-note-'))
  try {
    const file = path.join(dir, 'p.montage')
    // Same serialisations as projects.ts: the file (writeEnvelope), the autosave (writeSession) and a backup (raw copy of the file).
    await writeAtomic(file, JSON.stringify(sealProject(key, record, project), null, 2))
    const session = path.join(dir, 'session.json')
    await writeAtomic(session, JSON.stringify({ version: 3, sealed: sealProject(key, record, { version: 3, project, filePath: file, dirty: true }) }))
    const backup = path.join(dir, 'backup.json')
    await copyFile(file, backup)
    for (const f of [file, session, backup]) assert.ok(!(await readFile(f, 'utf8')).includes(CANARY), `${path.basename(f)} leaks the note`)
    const env = JSON.parse(await readFile(file, 'utf8'))
    assert.ok(isProtectedEnvelope(env))
    const back = openEnvelope(key, env) as typeof project
    assert.equal(back.music.tracks[0].note, CANARY, 'the note comes back after a protected save and reopen')
    // control: the same serialisation without the seal does contain it, so the scan above can detect a leak
    assert.ok(JSON.stringify(project).includes(CANARY))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  const graph = sectionToGraph(withNote.section, () => undefined)
  assert.ok(graph.ok)
  if (graph.ok) assert.equal(serializeGraph(graph.value).includes(CANARY), false, 'the native graph carries no note')
})
