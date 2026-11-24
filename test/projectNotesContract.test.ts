import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KNOWN_FEATURES, deriveRequires, newerFileReason, withRequires } from '../src/shared/montage/migrate'
import { emptyMusicSection, readMusic, sanitiseNote, type MusicSection } from '../src/shared/music/model'
import {
  LEGACY_NOTE_ID,
  PROJECT_NOTES_FEATURE,
  TRACK_NOTES_MAX,
  cleanTimelineNotes,
  cleanTrackNotes,
  legacyNoteAsTrackNote,
  musicUsesProjectNotes,
  openNoteCount
} from '../src/shared/music/projectNotes'

const track = (extra: Record<string, unknown> = {}) => ({ id: 't1', type: 'audio', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false, ...extra })
function section(trackExtra: Record<string, unknown> = {}, sectionExtra: Record<string, unknown> = {}): MusicSection {
  return { ...emptyMusicSection(), tracks: [track(trackExtra)], ...sectionExtra } as MusicSection
}
const okSection = (raw: unknown): MusicSection => {
  const r = readMusic(raw)
  assert.equal(r.status, 'ok')
  return (r as { section: MusicSection }).section
}
const arrangement = { scenes: [] } as never
const one = [{ id: 'a', type: 'idea', status: 'open', text: 'x' }]

test('old project without notes loads unchanged (no notes fields appear)', () => {
  const s = okSection(section({ note: 'keep me' }))
  assert.equal(s.tracks[0].note, 'keep me')
  assert.equal('trackNotes' in s.tracks[0], false)
  assert.equal('timelineNotes' in s, false)
})

test('track notes v2 round-trip through readMusic', () => {
  const trackNotes = [
    { id: 'a', type: 'idea', status: 'open', text: 'Try a key change', updatedAt: 1700000000000 },
    { id: 'b', type: 'mix', status: 'done', text: 'Lower the hats' }
  ]
  const s = okSection(section({ trackNotes }))
  assert.deepEqual(s.tracks[0].trackNotes, trackNotes)
  assert.deepEqual(okSection(s).tracks[0].trackNotes, trackNotes)
  assert.equal(openNoteCount(s.tracks[0].trackNotes), 1)
})

test('timeline notes round-trip; point note has no end', () => {
  const timelineNotes = [
    { id: 'p', text: 'Chorus starts', start: 48000 },
    { id: 'r', text: 'Fix this part', type: 'change', status: 'open', start: 96000, end: 144000, trackId: 't1', clipId: 'c1' }
  ]
  const s = okSection(section({}, { timelineNotes }))
  assert.deepEqual(s.timelineNotes, timelineNotes)
  assert.equal('end' in s.timelineNotes![0], false)
})

test('unusable entries are dropped, unknown type/status fall back, rest of section loads', () => {
  const s = okSection(section({
    trackNotes: [
      { id: 'a', type: 'weird', status: 'maybe', text: 'x\u0000y' },
      { id: 'a', type: 'idea', status: 'open', text: 'duplicate id' },
      { id: '', text: 'no id' },
      { id: 'c', text: '   ' },
      'junk'
    ]
  }, { timelineNotes: [{ id: 'n', text: 'bad start', start: -5 }, { id: 'm', text: 'ok', start: 10, end: 5 }] }))
  assert.deepEqual(s.tracks[0].trackNotes, [{ id: 'a', type: 'other', status: 'open', text: 'xy' }])
  assert.deepEqual(s.timelineNotes, [{ id: 'm', text: 'ok', start: 10 }])
  assert.equal(s.tracks.length, 1)
})

test('all-unusable lists are removed, not kept empty', () => {
  const s = okSection(section({ trackNotes: [{ id: '', text: '' }] }, { timelineNotes: [] }))
  assert.equal('trackNotes' in s.tracks[0], false)
  assert.equal('timelineNotes' in s, false)
})

test('cleaners cap list length and ignore non-arrays', () => {
  const many = Array.from({ length: TRACK_NOTES_MAX + 20 }, (_, i) => ({ id: `n${i}`, text: 't' }))
  assert.equal(cleanTrackNotes(many)!.length, TRACK_NOTES_MAX)
  assert.equal(cleanTrackNotes('x'), undefined)
  assert.equal(cleanTimelineNotes({}), undefined)
})

test('legacy MusicTrack.note is preserved next to trackNotes and still sanitised', () => {
  const s = okSection(section({ note: 'legacy\nnote', trackNotes: [{ id: 'a', text: 'new' }] }))
  assert.equal(s.tracks[0].note, sanitiseNote('legacy\nnote'))
  assert.equal(s.tracks[0].note, 'legacy note')
  assert.equal(s.tracks[0].trackNotes!.length, 1)
})

test('legacy note displays as one open "other" note only when trackNotes is absent; nothing is written', () => {
  const t = { note: 'old text' }
  assert.deepEqual(legacyNoteAsTrackNote(t), { id: LEGACY_NOTE_ID, type: 'other', status: 'open', text: 'old text' })
  assert.deepEqual(t, { note: 'old text' })
  assert.equal(legacyNoteAsTrackNote({ note: 'x', trackNotes: [{ id: 'a', type: 'idea', status: 'open', text: 'y' }] }), null)
  assert.equal(legacyNoteAsTrackNote({ note: '  ' }), null)
  assert.equal(legacyNoteAsTrackNote({}), null)
})

test('reserved midi track keeps its own opaque `notes` data and does not stamp project-notes', () => {
  const m = section({ type: 'midi', notes: [[60, 0, 480]] })
  assert.equal(musicUsesProjectNotes(m), false)
  assert.equal(deriveRequires({ arrangement, music: m }).includes(PROJECT_NOTES_FEATURE), false)
  assert.deepEqual(okSection(m).tracks[0].notes, [[60, 0, 480]])
})

test('requires: project-notes stamped only when v2 notes exist', () => {
  const without = deriveRequires({ arrangement, music: section({ note: 'legacy only' }) })
  assert.equal(without.includes(PROJECT_NOTES_FEATURE), false)
  assert.equal(musicUsesProjectNotes(section({ note: 'legacy only' })), false)
  assert.equal(musicUsesProjectNotes(section({ trackNotes: [] })), false)

  assert.equal(deriveRequires({ arrangement, music: section({ trackNotes: one }) }).includes(PROJECT_NOTES_FEATURE), true)
  const withTimeline = deriveRequires({ arrangement, music: section({}, { timelineNotes: [{ id: 'a', text: 'x', start: 0 }] }) })
  assert.equal(withTimeline.includes(PROJECT_NOTES_FEATURE), true)

  const stamped = withRequires({ arrangement, requires: undefined as string[] | undefined, music: section({ trackNotes: one }) })
  assert.ok(stamped.requires!.includes(PROJECT_NOTES_FEATURE))
  assert.equal(withRequires({ arrangement, requires: [PROJECT_NOTES_FEATURE], music: section() }).requires, undefined)
})

test('this build knows the feature; a build without it would refuse to save (unknown id is refused here)', () => {
  assert.ok(KNOWN_FEATURES.includes(PROJECT_NOTES_FEATURE))
  assert.equal(newerFileReason({ version: 4, requires: [PROJECT_NOTES_FEATURE] }), null)
  assert.notEqual(newerFileReason({ version: 4, requires: ['project-notes-from-the-future'] }), null)
})
