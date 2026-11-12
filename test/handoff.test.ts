import assert from 'node:assert/strict'
import test from 'node:test'
import { completeHandoff, linkStatus, problemLinks, revertHandoff, startHandoff, unlinkHandoff } from '../src/shared/handoff'
import { applyMusicCommand } from '../src/shared/music/model'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { AudioTrack, Project } from '../src/shared/types'

const IDS = { trackId: 'mt1', clipId: 'mc1', sourceId: 'ms1' }
const orig: AudioTrack = { id: 'a1', path: 'C:\\audio\\song.wav', name: 'song.wav', duration: 30 }
const bounce: AudioTrack = { id: 'a2', path: 'C:\\audio\\song-edit.wav', name: 'song-edit.wav', duration: 20 }

function project(): Project {
  return {
    version: 4,
    media: [],
    audio: [{ ...orig }],
    arrangement: { music: [{ id: 'p1', sourceId: 'a1', in: 2, duration: 10 }] },
    render: {},
    panels: []
  } as unknown as Project
}

test('start: adds a music track, keeps the original, links the piece; input untouched', () => {
  const p = project()
  const before = JSON.stringify(p)
  const r = startHandoff(p, 'p1', IDS)
  assert.ok(r.ok)
  assert.equal(JSON.stringify(p), before)
  assert.equal(r.project.audio.length, 1)
  assert.equal(r.project.arrangement.music![0].link!.originalSourceId, 'a1')
  const sec = r.project.music as { tracks: Array<{ id: string; clips: Array<{ sourceStart: number; length: number }> }> }
  const t = sec.tracks.find((x) => x.id === 'mt1')!
  assert.equal(t.clips[0].sourceStart, 2 * 48000)
  assert.equal(t.clips[0].length, 10 * 48000)
  assert.equal(linkStatus(r.project, 'p1'), 'ok')
})

test('start twice is idempotent; missing audio and unknown piece refused', () => {
  const r = startHandoff(project(), 'p1', IDS)
  assert.ok(r.ok)
  const again = startHandoff(r.project, 'p1', { trackId: 'x', clipId: 'y', sourceId: 'z' })
  assert.ok(again.ok && again.project === r.project)
  assert.equal(startHandoff(project(), 'nope', IDS).ok, false)
  const p = project()
  p.audio[0].missing = true
  assert.equal(startHandoff(p, 'p1', IDS).ok, false)
})

test('bounce replaces the piece, keeps the original; revert and re-bounce work', () => {
  const s = startHandoff(project(), 'p1', IDS)
  assert.ok(s.ok)
  const c = completeHandoff(s.project, 'p1', bounce)
  assert.ok(c.ok)
  const piece = c.project.arrangement.music![0]
  assert.equal(piece.sourceId, 'a2')
  assert.deepEqual(c.project.audio.map((a) => a.id), ['a1', 'a2'])
  assert.equal(linkStatus(c.project, 'p1'), 'ok')
  const v = revertHandoff(c.project, 'p1')
  assert.ok(v.ok)
  assert.equal(v.project.arrangement.music![0].sourceId, 'a1')
  assert.equal(v.project.arrangement.music![0].in, 2)
  assert.equal(v.project.audio.length, 2)
  assert.equal(completeHandoff(s.project, 'p1', orig).ok, false)
})

test('editing the music side after a bounce makes the link stale', () => {
  const s = startHandoff(project(), 'p1', IDS)
  assert.ok(s.ok)
  const c = completeHandoff(s.project, 'p1', bounce)
  assert.ok(c.ok)
  const m = applyMusicCommand(c.project.music, { op: 'setClipGain', id: 'mc1', gainDb: -6 })
  assert.ok(m.ok)
  const edited = { ...c.project, music: m.section as unknown as Record<string, unknown> }
  assert.equal(linkStatus(edited, 'p1'), 'stale')
  assert.deepEqual(problemLinks(edited), [{ pieceId: 'p1', status: 'stale' }])
})

test('missing linked music track is detected; unlink keeps audio and music', () => {
  const s = startHandoff(project(), 'p1', IDS)
  assert.ok(s.ok)
  const c = completeHandoff(s.project, 'p1', bounce)
  assert.ok(c.ok)
  const gone = applyMusicCommand(c.project.music, { op: 'removeTrack', id: 'mt1' })
  assert.ok(gone.ok)
  const broken = { ...c.project, music: gone.section as unknown as Record<string, unknown> }
  assert.equal(linkStatus(broken, 'p1'), 'missing')
  assert.equal(completeHandoff(broken, 'p1', { ...bounce, id: 'a3' }).ok, false)
  const u = unlinkHandoff(broken, 'p1')
  assert.equal(linkStatus(u, 'p1'), 'none')
  assert.equal(u.arrangement.music![0].sourceId, 'a2')
  assert.equal(u.audio.length, 2)
  assert.deepEqual(problemLinks(u), [])
})

test('the link survives normalizeProject', () => {
  const real = normalizeProject({ version: 4, media: [], audio: [{ ...orig }], seed: 1 } as unknown as Project)
  real.arrangement = { ...real.arrangement, music: [{ id: 'p1', sourceId: 'a1', in: 2, duration: 10 }] }
  const s = startHandoff(real, 'p1', IDS)
  assert.ok(s.ok)
  const n = normalizeProject(JSON.parse(JSON.stringify(s.project)))
  assert.equal(n.arrangement.music![0].link?.trackId, 'mt1')
})
