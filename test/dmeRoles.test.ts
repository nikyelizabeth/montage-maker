import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyMusicSection, type MusicClip, type MusicSection, type MusicTrack } from '../src/shared/music/model'
import { dmeRoleFromName, dmeRoleOf, parseDmeRole, setDmeRole } from '../src/shared/music/dmeRoles'
import { audibleStemTracks, planStems, validateRenderRequest } from '../src/shared/audioRender'
import { planStemVariants } from '../src/shared/stemVariants'
import { mixRenderRequest, mixSummary, DEFAULT_MIX_CHOICES } from '../src/shared/exportGoals'

const clip = (id: string, kind: 'project' | 'library' | 'music' = 'music'): MusicClip =>
  ({ id, media: { kind, id: `m-${id}` }, sourceStart: 0, length: 48000, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }) as unknown as MusicClip
const track = (id: string, name: string, extra: Partial<MusicTrack> = {}): MusicTrack => ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip(`c-${id}`)], ...extra })
const folder = (id: string, name: string, extra: Partial<MusicTrack> = {}): MusicTrack => ({ id, type: 'folder', name, gainDb: 0, pan: 0, mute: false, solo: false, ...extra })
const section = (tracks: MusicTrack[], extra: Partial<MusicSection> = {}): MusicSection => ({ ...emptyMusicSection(), tracks, ...extra })

test('role words in names: case, numbers and separators; first role word wins; none = null', () => {
  assert.equal(dmeRoleFromName('VO 2'), 'dialogue')
  assert.equal(dmeRoleFromName('Lav_mic'), 'dialogue')
  assert.equal(dmeRoleFromName('Interview2'), 'dialogue')
  assert.equal(dmeRoleFromName('Door SFX'), 'effects')
  assert.equal(dmeRoleFromName('Foley steps'), 'effects')
  assert.equal(dmeRoleFromName('Score - strings'), 'music')
  assert.equal(dmeRoleFromName('Lead vocal'), null)
  assert.equal(dmeRoleFromName('Lead vox'), null)
  assert.equal(dmeRoleFromName(''), null)
  assert.equal(parseDmeRole('effects'), 'effects')
  assert.equal(parseDmeRole('Effects'), null)
  assert.equal(parseDmeRole(3), null)
})

test('role order: own tag > folder tag > own name > folder name > Combined video media > music', () => {
  const s = section([
    folder('fd', 'Dialogue'),
    folder('ft', 'Stuff', { dmeRole: 'effects' }),
    track('a', 'Boom', { dmeRole: 'music' }),
    track('b', 'VO', { parent: 'ft' }),
    track('c', 'Take 1', { parent: 'fd' }),
    track('d', 'Foley', { parent: 'fd' }),
    track('e', 'Guitar'),
    track('f', 'Camera A', { clips: [clip('v1', 'project'), clip('v2', 'project')] }),
    track('g', 'Bad tag', { dmeRole: 'speech' }),
    { id: 'm', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false }
  ])
  assert.deepEqual(dmeRoleOf(s, 'a'), { role: 'music', reason: 'tag' })
  assert.deepEqual(dmeRoleOf(s, 'b'), { role: 'effects', reason: 'folderTag' })
  assert.deepEqual(dmeRoleOf(s, 'c'), { role: 'dialogue', reason: 'folderName' })
  assert.deepEqual(dmeRoleOf(s, 'd'), { role: 'effects', reason: 'name' })
  assert.deepEqual(dmeRoleOf(s, 'e'), { role: 'music', reason: 'default' })
  // Not a Combined project: video-side media alone does not make dialogue.
  assert.deepEqual(dmeRoleOf(s, 'f'), { role: 'music', reason: 'default' })
  assert.deepEqual(dmeRoleOf(s, 'g'), { role: 'music', reason: 'default' })
  assert.deepEqual(dmeRoleOf(s, 'm'), { role: 'music', reason: 'default' })
  assert.deepEqual(dmeRoleOf(s, 'nope'), { role: 'music', reason: 'default' })
})

test('Combined auto-map: audio tracks whose clips all come from the video side are dialogue; mixed or named tracks are not', () => {
  const tracks = [
    track('cam', 'Camera A', { clips: [clip('v1', 'project'), clip('v2', 'project')] }),
    track('mixed', 'Clip audio', { clips: [clip('v3', 'project'), clip('x', 'music')] }),
    track('named', 'Score', { clips: [clip('v4', 'project')] }),
    track('song', 'Song bed'),
    track('door', 'Door hits')
  ]
  const s = section(tracks, { combined: { videoReady: true, syncMusicVideo: true } })
  assert.deepEqual(dmeRoleOf(s, 'cam'), { role: 'dialogue', reason: 'combinedVideo' })
  assert.deepEqual(dmeRoleOf(s, 'mixed'), { role: 'music', reason: 'default' })
  assert.deepEqual(dmeRoleOf(s, 'named'), { role: 'music', reason: 'name' })
  const plan = planStems(s, 'Mix', 'wav', { mode: 'dme' })
  assert.deepEqual(plan.map((p) => [p.file, p.role, p.trackIds]), [
    ['Mix - 01 Dialogue.wav', 'dialogue', ['cam']],
    ['Mix - 02 Music.wav', 'music', ['mixed', 'named', 'song']],
    ['Mix - 03 Effects.wav', 'effects', ['door']]
  ])
})

test('DME stems: fixed numbers, empty roles skipped, master optional, every audible track in exactly one stem', () => {
  const s = section([track('m1', 'Piano'), track('fx', 'SFX'), track('mute', 'VO', { mute: true }), track('empty', 'Dialog', { clips: [] })])
  const plan = planStems(s, 'Film', 'wav', { mode: 'dme', includeMaster: true })
  assert.deepEqual(plan.map((p) => p.file), ['Film - 00 Master.wav', 'Film - 02 Music.wav', 'Film - 03 Effects.wav'])
  const ids = plan.flatMap((p) => p.trackIds)
  assert.deepEqual([...ids].sort(), [...audibleStemTracks(s)].sort())
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(planStems(section([track('q', 'VO', { mute: true })]), 'Mix', 'wav', { mode: 'dme', includeMaster: true }), [])
  // Multi-format batch keeps the role names and numbers.
  const req = { range: { kind: 'all' as const, tailSeconds: 0 }, bitDepth: 24 as const, dither: 'none' as const, stems: { mode: 'dme' as const }, variants: [{ container: 'flac' as const, bitDepth: 24 as const }] }
  assert.deepEqual(planStemVariants(s, 'Mix', req as never, { mode: 'dme' }).map((v) => v.file), ['Mix - 02 Music.wav', 'Mix - 03 Effects.wav', 'Mix - 02 Music.flac', 'Mix - 03 Effects.flac'])
})

test('render request accepts the dme stems mode; the export dialog choice maps to it', () => {
  const ok = validateRenderRequest({ range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none', stems: { mode: 'dme', master: true } })
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.ok && ok.value.stems, { mode: 'dme', master: true })
  assert.equal(validateRenderRequest({ range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none', stems: { mode: 'roles' } }).ok, false)
  const c = { ...DEFAULT_MIX_CHOICES, stems: 'dme' as const }
  assert.deepEqual(mixRenderRequest(c).stems, { mode: 'dme' })
  assert.match(mixSummary(c), /dialogue, music and effects/)
})

test('setDmeRole tags and clears one track and keeps every other field', () => {
  const s = section([track('a', 'Boom', { note: 'n', color: '#112233' }), track('b', 'Other')])
  const tagged = setDmeRole(s, 'a', 'effects')
  assert.equal(tagged.tracks[0]!['dmeRole'], 'effects')
  assert.equal(tagged.tracks[0]!.note, 'n')
  assert.equal(tagged.tracks[1], s.tracks[1])
  assert.deepEqual(dmeRoleOf(tagged, 'a'), { role: 'effects', reason: 'tag' })
  const cleared = setDmeRole(tagged, 'a', null)
  assert.equal('dmeRole' in cleared.tracks[0]!, false)
  assert.equal(setDmeRole(s, 'zzz', 'music'), s)
})
