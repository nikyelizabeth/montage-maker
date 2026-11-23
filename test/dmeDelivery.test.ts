import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyMusicSection, type MusicClip, type MusicSection, type MusicTrack } from '../src/shared/music/model'
import { buildDmeManifest, dmeManifestJson, planDmeDelivery } from '../src/shared/music/dmeDelivery'
import { planStems } from '../src/shared/audioRender'

const clip = (id: string): MusicClip => ({ id, media: { kind: 'music', id: `m-${id}` }, sourceStart: 0, length: 48000, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }) as unknown as MusicClip
const track = (id: string, name: string, extra: Partial<MusicTrack> = {}): MusicTrack => ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip(`c-${id}`)], ...extra })
const section = (tracks: MusicTrack[]): MusicSection => ({ ...emptyMusicSection(), tracks })
const sha = 'a'.repeat(64)

test('plan: roles cover audible tracks, missing role is a note, numbers stay put', () => {
  const s = section([track('a', 'VO'), track('b', 'Score'), track('c', 'Guitar'), track('m', 'Muted VO', { mute: true })])
  const p = planDmeDelivery(s, 'Show', 'wav')
  assert.deepEqual(p.problems, [])
  assert.deepEqual(p.stems.map((x) => [x.index, x.role]), [[1, 'dialogue'], [2, 'music']])
  assert.deepEqual(p.missingRoles, ['effects'])
  assert.deepEqual(p.defaulted, ['Guitar'])
  assert.ok(p.notes.some((n) => /No effects stem/.test(n)))
  assert.equal(p.manifestFile, 'Show - DME manifest.json')
  assert.deepEqual(p.stems, planStems(s, 'Show', 'wav', { mode: 'dme' }))
})

test('plan: nothing audible is a problem', () => {
  const p = planDmeDelivery(section([track('a', 'VO', { mute: true })]), 'Show', 'wav')
  assert.equal(p.stems.length, 0)
  assert.equal(p.problems.length, 1)
})

test('manifest: lists written stems with hash, refuses a missing or bad result', () => {
  const s = section([track('a', 'VO'), track('b', 'SFX')])
  const p = planDmeDelivery(s, 'Show', 'wav')
  const res = p.stems.map((x, i) => ({ file: x.file, bytes: 100 + i, sha256: sha, integratedLufs: -23 }))
  const m = buildDmeManifest(p, res, { title: 'Show', sampleRate: 48000, format: 'WAV 24-bit' })
  assert.deepEqual(m.files.map((f) => [f.number, f.role, f.tracks]), [[1, 'dialogue', ['VO']], [3, 'effects', ['SFX']]])
  assert.equal(m.files[0]!.integratedLufs, -23)
  assert.equal(m.files[0]!.truePeakDb, undefined)
  assert.deepEqual(m.missingRoles, ['music'])
  assert.ok(dmeManifestJson(m).endsWith('}\n'))
  assert.throws(() => buildDmeManifest(p, res.slice(1), { title: 't', sampleRate: 48000, format: 'x' }), /not rendered/)
  assert.throws(() => buildDmeManifest(p, res.map((r) => ({ ...r, sha256: 'zz' })), { title: 't', sampleRate: 48000, format: 'x' }), /checksum/)
})
