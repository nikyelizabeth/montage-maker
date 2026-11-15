// Acoustic Space Designer, "Save space": the IR source, the preset and (optionally) the convolution reverb that plays it are
// ONE undo step; undo restores sources, spaces and the insert exactly. A plain saved space IR (`<data>/spaces/<sha>.wav`) is
// an ordinary source, so protecting the project later still converts it.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { convIrState } from '../src/shared/music/convIr'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { normalizeProject } from '../src/shared/montage/migrate'
import { DEFAULT_SPACE_EDIT, insertSpace, saveSpaceCommand, sectionSpaces, spaceSourceFromSave, type SpacePreset } from '../src/shared/music/spacePresets'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const store = await import('../src/renderer/src/store/project')
const edits = await import('../src/renderer/src/store/musicEdits')

const SR = 48000
const reverb = (): MusicInsert => ({ ...newInsert('r1', 'convReverb'), params: [1, 0, 100, 100, 0, 0, 0, 0] })
const section = (): MusicSection => ({ ...emptyMusicSection(), master: { gainDb: 0, inserts: [reverb()] }, sources: [{ id: 'old', ref: 'C:/a.wav', name: 'a.wav', duration: 1, channels: 2, sampleRate: SR }], spaces: [{ id: 'junk', name: 7 }] })
const saved = { ref: 'C:/data/spaces/' + 'ab'.repeat(32) + '.wav', name: 'ab.wav', duration: 0.8, channels: 1, sourceRate: SR, presetName: 'Kitchen' }

test('save space: source + preset + reverb in one undo step; undo restores everything exactly', () => {
  store.load(normalizeProject({ version: 4, media: [], audio: [], panels: [], seed: 1, render: DEFAULT_RENDER_SETTINGS, music: section() } as never), 'C:/p.montage.json')
  const before = JSON.stringify(store.getState().project.music)
  const sec = store.getState().project.music as MusicSection
  const src = spaceSourceFromSave(saved, sec.sources ?? [], () => 'sp-src')
  assert.deepEqual(src, { id: 'sp-src', ref: saved.ref, name: 'Kitchen', duration: 0.8, channels: 1, sampleRate: SR })
  const preset: SpacePreset = { id: 'sp1', name: 'Kitchen', source: src.id, edit: DEFAULT_SPACE_EDIT, origin: 'measured' }
  const cmd = saveSpaceCommand(sec, src, preset, { target: '@master', chain: sec.master.inserts ?? [], insertId: 'r1' })
  assert.equal(edits.musicCommand(cmd), null)
  assert.equal(store.scopedUndoLabel('music'), 'Save space')
  const after = store.getState().project.music as MusicSection
  assert.deepEqual(after.sources!.map((s) => s.id), ['old', 'sp-src'])
  assert.deepEqual(after.spaces, [{ id: 'junk', name: 7 }, preset], 'malformed presets kept, new one added')
  assert.deepEqual(sectionSpaces(after).map((p) => p.id), ['sp1'])
  const ins = after.master.inserts![0]!
  assert.equal(insertSpace(ins, sectionSpaces(after))?.id, 'sp1')
  assert.deepEqual(convIrState(ins, after), { kind: 'user', source: src })
  assert.equal(store.undoScope('music'), true)
  assert.equal(JSON.stringify(store.getState().project.music), before, 'one step: sources, spaces and insert all restored')
  assert.equal(store.undoScope('music'), false)
})

test('save space without a reverb to point at; same IR again reuses its source; a missing insert id adds only the preset', () => {
  const sec = section()
  const src = spaceSourceFromSave(saved, sec.sources ?? [], () => 'sp-src')
  const p1: SpacePreset = { id: 'sp1', name: 'Kitchen', source: src.id, edit: DEFAULT_SPACE_EDIT, origin: 'measured' }
  const r = applyMusicCommand(sec, saveSpaceCommand(sec, src, p1))
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(r.section.master.inserts, sec.master.inserts, 'no insert changed')
  const again = spaceSourceFromSave(saved, r.section.sources ?? [], () => 'other')
  assert.equal(again.id, 'sp-src', 'content-addressed ref: the existing source is reused')
  const p2: SpacePreset = { ...p1, id: 'sp2', name: 'Kitchen 2' }
  const r2 = applyMusicCommand(r.section, saveSpaceCommand(r.section, again, p2, { target: '@master', chain: r.section.master.inserts ?? [], insertId: 'nope' }))
  assert.ok(r2.ok)
  if (!r2.ok) return
  assert.equal(r2.section.sources!.length, 2, 'no duplicate source')
  assert.deepEqual(sectionSpaces(r2.section).map((p) => p.id), ['sp1', 'sp2'])
  const cleared = applyMusicCommand(r2.section, { op: 'setSpaces', spaces: [] })
  assert.ok(cleared.ok && !('spaces' in cleared.section), 'an empty list removes the key')
  assert.equal(applyMusicCommand(sec, { op: 'setSpaces', spaces: 'x' as never }).ok, false)
})

test('protecting the project converts a plain saved space IR (spaces/<sha>.wav) like any other source', async () => {
  const { setDataDir } = await import('../src/main/platform')
  const { keyring } = await import('../src/main/keyring')
  const { migrateMusicAudio } = await import('../src/main/audioProtectionMigration')
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-space-migrate-'))
  setDataDir(dir)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  try {
    const domain = (await keyring.create('project', 'test')).record.id
    await mkdir(path.join(dir, 'spaces'), { recursive: true })
    const ref = path.join(dir, 'spaces', 'cd'.repeat(32) + '.wav')
    await writeFile(ref, randomBytes(2048))
    const preset: SpacePreset = { id: 'sp1', name: 'Hall', source: 'sp-src', edit: DEFAULT_SPACE_EDIT, origin: 'measured' }
    const project = { music: { ...emptyMusicSection(), sources: [{ id: 'sp-src', ref, name: 'Hall', duration: 1, channels: 1, sampleRate: SR }], spaces: [preset] } }
    const out = await migrateMusicAudio(project, domain, async () => {})
    assert.match(out.music.sources[0]!.ref, /^mmaudio:/)
    assert.deepEqual(out.music.spaces, [preset], 'the preset still names the same source id')
    assert.deepEqual(sectionSpaces(out.music as never).map((p) => p.id), ['sp1'])
  } finally {
    keyring.lockAll(); keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
