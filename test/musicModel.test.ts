import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Keyring } from '../src/main/keyring'
import { openEnvelope, sealProject } from '../src/main/projectFile'
import { isLegacyProject, normalizeProject, normalizeSession } from '../src/shared/montage/migrate'
import {
  MUSIC_CAPS,
  MUSIC_VERSION,
  applyMusicCommand,
  emptyMusicSection,
  migrateMusic,
  missingMusicClips,
  musicHasContent,
  musicMediaIds,
  musicNeedsMigration,
  readMusic,
  type MusicCommand,
  type MusicSection
} from '../src/shared/music/model'
import { deriveKinds, withDerivedKinds } from '../src/shared/projectKind'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const store = await import('../src/renderer/src/store/project')
const edits = await import('../src/renderer/src/store/musicEdits')

const item = (i: number): MediaItem => ({
  id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 2, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: []
})
const raw = (media: MediaItem[], extra: object = {}): never => ({ version: 4, media, audio: [], panels: [], seed: 5, render: DEFAULT_RENDER_SETTINGS, ...extra }) as never
const clip = (id: string, mediaId = 'a1') => ({ id, media: { kind: 'project' as const, id: mediaId }, sourceStart: 0, length: 48000, start: 0, anchor: 'musical' as const, gainDb: 0, fadeIn: 0, fadeOut: 0 })
const must = (r: ReturnType<typeof applyMusicCommand>): MusicSection => {
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const run = (s: unknown, ...cmds: MusicCommand[]): MusicSection => {
  let cur = s
  for (const c of cmds) cur = must(applyMusicCommand(cur, c))
  return cur as MusicSection
}

test('unknown keys survive every command and a JSON round trip, at every level', () => {
  const s = {
    ...emptyMusicSection(),
    future: { a: [1, 2, { b: 3 }] },
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, color: '#f00', clips: [{ ...clip('c1'), warp: { mode: 'x' } }] }],
    master: { gainDb: 0, limiter: true },
    markers: [{ id: 'k1', sample: 5, name: 'm', note: 'n' }]
  }
  const out = run(
    s,
    { op: 'setTrack', id: 't1', gainDb: -3 },
    { op: 'moveClip', id: 'c1', start: 100 },
    { op: 'trimClip', id: 'c1', sourceStart: 10, length: 1000, start: 100 },
    { op: 'addMarker', id: 'k2', sample: 9, name: 'x' },
    { op: 'setTempo', tick: 960, bpm: 90 }
  )
  assert.deepEqual(out.future, s.future)
  assert.equal(out.tracks[0].color, '#f00')
  assert.deepEqual(out.tracks[0].clips![0].warp, { mode: 'x' })
  assert.equal(out.master.limiter, true)
  assert.equal(out.markers[0].note, 'n')
  assert.deepEqual(JSON.parse(JSON.stringify(out)), out)
  // the input object is not changed
  assert.equal(s.tracks[0].gainDb, 0)
  // a project carries it byte for byte through normalize
  const p = normalizeProject(raw([], { music: out }))
  assert.equal(JSON.stringify(p.music), JSON.stringify(out))
})

test('a newer section loads read-only with a notice and is kept unchanged', () => {
  const m = { version: MUSIC_VERSION + 1, sampleRate: 48000, tracks: 'whatever', extra: { z: 1 } }
  const r = readMusic(m)
  assert.equal(r.status, 'newer')
  assert.match((r as { notice: string }).notice, /newer version/)
  const res = applyMusicCommand(m, { op: 'addTrack', id: 't', name: 'x' })
  assert.equal(res.ok, false)
  const p = normalizeProject(raw([item(0)], { music: m }))
  assert.equal(JSON.stringify(p.music), JSON.stringify(m))
  assert.deepEqual(deriveKinds(p), ['video', 'music'])
})

test('an SH1b opaque object loads, is preserved and is not editable', () => {
  const m = { tracks: [{ id: 't1', notes: [60, 62], plugin: { state: 'AAEC/w==' } }] }
  assert.equal(readMusic(m).status, 'opaque')
  assert.equal(applyMusicCommand(m, { op: 'addTrack', id: 't', name: 'x' }).ok, false)
  assert.equal(JSON.stringify(normalizeProject(raw([], { music: m })).music), JSON.stringify(m))
})

test('a corrupt section fails with a specific reason; the project still opens and the raw data is kept', () => {
  const cases: [string, unknown, RegExp][] = [
    ['sample rate', { ...emptyMusicSection(), sampleRate: 12345 }, /sampleRate/],
    ['tempo map', { ...emptyMusicSection(), tempoMap: [{ tick: 5, bpm: 120 }] }, /tempo\/signature map: first tempo/],
    ['version', { ...emptyMusicSection(), version: 'x' }, /version/],
    ['track gain', { ...emptyMusicSection(), tracks: [{ id: 't', type: 'audio', name: 'a', gainDb: 999, pan: 0, mute: false, solo: false }] }, /track t: gain/],
    ['media path', { ...emptyMusicSection(), tracks: [{ id: 't', type: 'audio', name: 'a', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ ...clip('c'), media: { kind: 'project', id: 'C:/x/y.wav' } }] }] }, /media reference/],
    ['duplicate track', { ...emptyMusicSection(), tracks: [1, 2].map(() => ({ id: 't', type: 'audio', name: 'a', gainDb: 0, pan: 0, mute: false, solo: false })) }, /duplicated/],
    ['not an object', ['x'], /not an object/]
  ]
  for (const [name, m, re] of cases) {
    const r = readMusic(m)
    assert.equal(r.status, 'corrupt', name)
    assert.match((r as { reason: string }).reason, re, name)
    assert.equal(applyMusicCommand(m, { op: 'addTrack', id: 'n', name: 'n' }).ok, false, name)
    const p = normalizeProject(raw([item(0)], { music: m }))
    assert.equal(p.media.length, 1, name)
    if (!Array.isArray(m)) assert.equal(JSON.stringify(p.music), JSON.stringify(m), name)
  }
})

test('size caps', () => {
  const tracks = Array.from({ length: MUSIC_CAPS.tracks + 1 }, (_, i) => ({ id: `t${i}`, type: 'audio', name: 'a', gainDb: 0, pan: 0, mute: false, solo: false }))
  assert.match((readMusic({ ...emptyMusicSection(), tracks }) as { reason: string }).reason, /tracks/)
  const full = { ...emptyMusicSection(), tracks: tracks.slice(0, MUSIC_CAPS.tracks) }
  assert.equal(applyMusicCommand(full, { op: 'addTrack', id: 'extra', name: 'x' }).ok, false)
  const clips = Array.from({ length: MUSIC_CAPS.clips + 1 }, (_, i) => clip(`c${i}`))
  assert.match((readMusic({ ...emptyMusicSection(), tracks: [{ ...tracks[0], clips }] }) as { reason: string }).reason, /clips/)
  const tempo = Array.from({ length: MUSIC_CAPS.tempoEvents + 1 }, (_, i) => ({ tick: i, bpm: 120 }))
  assert.match((readMusic({ ...emptyMusicSection(), tempoMap: tempo }) as { reason: string }).reason, /tempoMap/)
})

test('reserved track types are rejected for editing but their data is preserved', () => {
  for (const type of ['midi', 'instrument', 'drum']) {
    const r = applyMusicCommand(emptyMusicSection(), { op: 'addTrack', id: 'x', name: 'x', type })
    assert.equal(r.ok, false)
    assert.match((r as { reason: string }).reason, /not supported yet/)
  }
  const s = { ...emptyMusicSection(), tracks: [{ id: 'm1', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, notes: [[60, 0, 480]] }] }
  assert.equal(readMusic(s).status, 'ok')
  // DAW-D18b: fader/pan/lock are now allowed on MIDI tracks (test/instrumentStrip.test.ts); audio-side fields like trim stay refused.
  for (const c of [{ op: 'removeTrack', id: 'm1' }, { op: 'renameTrack', id: 'm1', name: 'z' }, { op: 'setTrack', id: 'm1', inputTrimDb: -3 }, { op: 'addClip', trackId: 'm1', clip: clip('c') }] as MusicCommand[]) {
    assert.equal(applyMusicCommand(s, c).ok, false, c.op)
  }
  // editing another track leaves the midi track untouched
  const out = run(s, { op: 'addTrack', id: 'a', name: 'A' })
  assert.deepEqual(out.tracks[0], s.tracks[0])
})

test('commands: setMaster changes the master gain and refuses out-of-range values', () => {
  const s = emptyMusicSection()
  assert.equal(run(s, { op: 'setMaster', gainDb: -4 }).master.gainDb, -4)
  assert.equal(applyMusicCommand(s, { op: 'setMaster', gainDb: 500 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setMaster', gainDb: -Infinity }).ok, false)
})

test('commands: tracks, clips, tempo, markers', () => {
  let s = run(
    undefined,
    { op: 'addTrack', id: 't1', name: 'Drums' },
    { op: 'addTrack', id: 't2', name: 'Bass' },
    { op: 'renameTrack', id: 't1', name: 'Kit' },
    { op: 'reorderTrack', id: 't2', to: 0 },
    { op: 'setTrack', id: 't1', gainDb: -6, pan: 0.5, mute: true, solo: true },
    { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'lib-1' }, length: 1000, start: 10, fadeIn: 100, fadeOut: 100 } },
    { op: 'moveClip', id: 'c1', start: 500, trackId: 't2' },
    { op: 'trimClip', id: 'c1', sourceStart: 5, length: 150, start: 505 },
    { op: 'addMarker', id: 'k', sample: 1, name: 'Verse' },
    { op: 'setTimeSig', bar: 5, num: 3, den: 4 },
    { op: 'setTempo', tick: 1920, bpm: 100 }
  )
  assert.deepEqual(s.tracks.map((t) => t.id), ['t2', 't1'])
  assert.equal(s.tracks[1].name, 'Kit')
  assert.deepEqual([s.tracks[1].gainDb, s.tracks[1].pan, s.tracks[1].mute, s.tracks[1].solo], [-6, 0.5, true, true])
  assert.equal(s.tracks[0].clips![0].start, 505)
  assert.equal(s.tracks[0].clips![0].fadeIn + s.tracks[0].clips![0].fadeOut <= 150, true)
  assert.equal(s.tempoMap.length, 2)
  assert.equal(s.timeSigMap.length, 2)
  assert.deepEqual(musicMediaIds(s), { project: [], library: ['lib-1'] })
  s = run(s, { op: 'removeClip', id: 'c1' }, { op: 'removeTrack', id: 't2' })
  assert.equal(s.tracks.length, 1)
  // refusals change nothing and say why
  for (const bad of [
    { op: 'addTrack', id: 't1', name: 'dup' },
    { op: 'setTrack', id: 'nope', mute: true },
    { op: 'setTrack', id: 't1', gainDb: 500 },
    { op: 'addClip', trackId: 't1', clip: { ...clip('x', 'C:/evil/a.wav') } },
    { op: 'setTempo', tick: 0, bpm: 0 },
    { op: 'reorderTrack', id: 't1', to: 9 }
  ] as MusicCommand[]) {
    assert.equal(applyMusicCommand(s, bad).ok, false, JSON.stringify(bad))
  }
})

test('media inventory lists ids; missing media is reported, never thrown', () => {
  const s = run(undefined, { op: 'addTrack', id: 't', name: 'T' }, { op: 'addClip', trackId: 't', clip: clip('c1', 'a1') }, { op: 'addClip', trackId: 't', clip: { ...clip('c2'), media: { kind: 'library', id: 'L1' } } })
  assert.deepEqual(musicMediaIds(s), { project: ['a1'], library: ['L1'] })
  assert.deepEqual(missingMusicClips(s, { project: new Set(), library: new Set(['L1']) }).map((u) => u.clipId), ['c1'])
  assert.deepEqual(missingMusicClips(s, { project: new Set(['a1']), library: null }), [])
  assert.deepEqual(musicMediaIds('garbage'), { project: [], library: [] })
  // a project referencing absent media opens normally
  assert.equal(normalizeProject(raw([], { music: s })).music !== undefined, true)
})

test('migrateMusic skeleton: backup first, stepwise, missing step refuses', () => {
  const v1 = { ...emptyMusicSection(), extra: 1 }
  assert.equal(musicNeedsMigration(v1), false)
  assert.equal(musicNeedsMigration({ version: 0 }), false)
  const r = migrateMusic(v1, 1, { 1: (s) => ({ ...s, renamed: true }) }, 2)
  assert.equal(r.section.version, 2)
  assert.equal(r.section.renamed, true)
  assert.equal(r.section.extra, 1)
  assert.deepEqual(r.backup, v1)
  assert.equal('renamed' in v1, false)
  assert.throws(() => migrateMusic(v1, 1, {}, 2), /no music migration/)
})

test('deriveKinds: empty default section is not music; tracks or markers are', () => {
  assert.equal(musicHasContent(emptyMusicSection()), false)
  assert.equal(deriveKinds({ media: [item(0)], music: emptyMusicSection() }), undefined)
  assert.equal(deriveKinds({ media: [], music: emptyMusicSection() }), undefined)
  const withTrack = run(undefined, { op: 'addTrack', id: 't', name: 'T' })
  assert.deepEqual(deriveKinds({ media: [], music: withTrack }), ['music'])
  assert.deepEqual(deriveKinds({ media: [item(0)], music: withTrack }), ['video', 'music'])
  assert.deepEqual(deriveKinds({ media: [], music: run(undefined, { op: 'addMarker', id: 'k', sample: 0, name: 'x' }) }), ['music'])
  assert.deepEqual(deriveKinds({ media: [], music: { anything: 1 } }), ['music'])
  assert.equal(deriveKinds({ media: [], music: {} }), undefined)
  const p = normalizeProject(raw([item(0)], { music: emptyMusicSection(), kinds: ['music'] }))
  assert.equal(p.kinds, undefined)
  assert.deepEqual(withDerivedKinds(p), p)
})

test('a video-only project is byte-identical after load/normalize/save-shape round trips; old versions load unchanged', () => {
  const p = normalizeProject(raw([item(0), item(1)]))
  const text = JSON.stringify(p)
  assert.equal('music' in p, false)
  assert.equal(JSON.stringify(normalizeProject(JSON.parse(text))), text)
  assert.equal(JSON.stringify(withDerivedKinds(p)), text)
  for (const v of [1, 2, 3]) {
    const old = normalizeProject({ version: v, media: [item(0)], audio: [], panels: [], seed: 1, render: DEFAULT_RENDER_SETTINGS } as never)
    assert.equal(old.version, 4)
    assert.equal(old.music, undefined)
    assert.equal(old.kinds, undefined)
  }
  assert.equal(isLegacyProject({ version: 3 }), true)
})

test('history: music steps interleave with video steps; Edit undoes the latest of any; Undo (Music) skips video steps', () => {
  store.load(normalizeProject(raw([item(0)])), 'C:/p.montage.json')
  const videoBefore = JSON.stringify({ ...store.getState().project, music: undefined })
  assert.equal(edits.musicCommand({ op: 'addTrack', id: 't1', name: 'A' }), null)
  store.edit('Video edit', (d) => void (d.render.photoDuration = 7))
  assert.equal(edits.musicCommand({ op: 'addTrack', id: 't2', name: 'B' }), null)
  store.edit('Video edit 2', (d) => void (d.render.photoDuration = 8))
  assert.equal(store.getState().project.music?.tracks && (store.getState().project.music!.tracks as unknown[]).length, 2)

  // the video edits never touched music, and music edits left video alone
  assert.equal(store.scopedUndoLabel('music'), 'Add track')
  // Undo (Music): removes track B only; the later video step stays
  assert.equal(store.undoScope('music'), true)
  let s = store.getState().project
  assert.equal((s.music!.tracks as unknown[]).length, 1)
  assert.equal(s.render.photoDuration, 8)
  assert.equal(store.undoScope('music'), true)
  s = store.getState().project
  assert.equal(s.music, undefined)
  assert.equal(s.render.photoDuration, 8)
  assert.equal(store.undoScope('music'), false)
  assert.equal(store.getState().dirty, true)

  // global undo takes the latest step of any section: the video edits
  store.undo()
  assert.equal(store.getState().project.render.photoDuration, 7)
  store.undo()
  assert.equal(JSON.stringify({ ...store.getState().project, music: undefined }), videoBefore)
  // redo order follows the undo order, nothing is lost
  store.redo()
  store.redo()
  store.redo()
  store.redo()
  s = store.getState().project
  assert.equal(s.render.photoDuration, 8)
  assert.equal((s.music!.tracks as unknown[]).length, 2)

  // refused command: no step, reason returned
  const before = store.getState().revision
  assert.match(edits.musicCommand({ op: 'addTrack', id: 'm', name: 'M', type: 'midi' }) ?? '', /not supported yet/)
  assert.equal(store.getState().revision, before)
})

test('video-only edits leave the music section object identical, and music edits leave the video part identical', () => {
  const music = run(undefined, { op: 'addTrack', id: 't1', name: 'A' })
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), media: [item(0)], music }, 'C:/q.montage.json')
  const m0 = store.getState().project.music
  store.edit('Video edit', (d) => void (d.render.photoDuration = 9))
  assert.equal(store.getState().project.music, m0)
  const media0 = store.getState().project.media
  const arr0 = store.getState().project.arrangement
  edits.musicCommand({ op: 'setTrack', id: 't1', gainDb: -2 }, { coalesce: 'gain' })
  edits.musicCommand({ op: 'setTrack', id: 't1', gainDb: -4 }, { coalesce: 'gain' })
  const s = store.getState().project
  assert.equal(s.media, media0)
  assert.equal(s.arrangement, arr0)
  assert.equal((s.music!.tracks as { gainDb: number }[])[0].gainDb, -4)
  // coalesced drag is one step
  assert.equal(store.undoScope('music'), true)
  assert.equal((store.getState().project.music!.tracks as { gainDb: number }[])[0].gainDb, 0)
})

test('autosave/recovery of a music edit, and an encrypted project with a music section', async () => {
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), media: [item(0)] }, null)
  edits.musicCommand({ op: 'addTrack', id: 't1', name: 'A' })
  edits.musicCommand({ op: 'addClip', trackId: 't1', clip: clip('c1') })
  const project = store.getState().project
  // autosave session round trip through JSON (what recovery reads)
  const session = normalizeSession(JSON.parse(JSON.stringify({ version: 3, project, filePath: null, dirty: true })), DEFAULT_RENDER_SETTINGS)!
  assert.equal(JSON.stringify(session.project.music), JSON.stringify(project.music))
  assert.equal(readMusic(session.project.music).status, 'ok')
  // protected project: the music section sits inside the sealed container, not beside it
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await k.create('project', 'project pass 01', { recovery: true })
  const saved = withDerivedKinds(project) as Project
  const env = sealProject(k.keyFor(record.id)!, record, saved)
  const text = JSON.stringify(env)
  assert.equal(text.includes('"tracks"') || text.includes('Add track') || text.includes('"t1"'), false)
  const back = openEnvelope(k.keyFor(record.id)!, env) as Project
  assert.equal(JSON.stringify(back.music), JSON.stringify(project.music))
  assert.deepEqual(back.kinds, ['video', 'music'])
})
