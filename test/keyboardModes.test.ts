import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_MODE_PREFS, PAD_KEYS, chordIndexForKey, diatonicChords, padIndexForKey, padNames, padPitch, parseModePrefs, strumOffsets
} from '../src/shared/music/keyboardModes'
import { HeldNotes } from '../src/shared/music/onScreenKeyboard'

const labels = (root: number, mode: 'major' | 'minor', v: 'triad' | 'seventh' | 'ninth'): string[] => diatonicChords(root, mode, v).map(c => c.label)

test('C minor triads spell with sharps and a diminished mark', () => {
  assert.deepEqual(labels(0, 'minor', 'triad'), ['Cm', 'D°', 'D#', 'Fm', 'Gm', 'G#', 'A#'])
})

test('C major and A minor share notes; F# major spells with sharps', () => {
  assert.deepEqual(labels(0, 'major', 'triad'), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°'])
  assert.deepEqual(labels(9, 'minor', 'triad'), ['Am', 'B°', 'C', 'Dm', 'Em', 'F', 'G'])
  assert.deepEqual(labels(6, 'major', 'triad'), ['F#', 'G#m', 'A#m', 'B', 'C#', 'D#m', 'F°']) // E#° spelled F°
})

test('voicings stack diatonic thirds', () => {
  const tri = diatonicChords(0, 'major', 'triad')[0]!
  const sev = diatonicChords(0, 'major', 'seventh')[0]!
  const nin = diatonicChords(0, 'major', 'ninth')[0]!
  assert.deepEqual(tri.pitches, [48, 52, 55])
  assert.deepEqual(sev.pitches, [48, 52, 55, 59])
  assert.deepEqual(nin.pitches, [48, 52, 55, 59, 62])
  assert.deepEqual(labels(0, 'major', 'seventh'), ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'B°7'])
  assert.deepEqual(labels(0, 'minor', 'ninth').slice(0, 3), ['Cm9', 'D°9', 'D#maj9'])
})

test('strum offsets: off is simultaneous, up goes low to high, down high to low', () => {
  assert.deepEqual(strumOffsets(3, 'off'), [0, 0, 0])
  assert.deepEqual(strumOffsets(3, 'up', 25), [0, 25, 50])
  assert.deepEqual(strumOffsets(3, 'down', 25), [50, 25, 0])
  assert.deepEqual(strumOffsets(0, 'up'), [])
})

test('pad key map: 12 unique keys over pitches 36..47; chord keys 1..7', () => {
  assert.equal(PAD_KEYS.length, 12)
  assert.equal(new Set(PAD_KEYS).size, 12)
  assert.equal(padIndexForKey('Q'), 0)
  assert.equal(padIndexForKey('v'), 11)
  assert.equal(padIndexForKey('p'), -1)
  assert.equal(padPitch(0), 36)
  assert.equal(padPitch(11), 47)
  assert.equal(chordIndexForKey('1'), 0)
  assert.equal(chordIndexForKey('7'), 6)
  assert.equal(chordIndexForKey('8'), -1)
})

test('pad names come from kit slots with default fallback', () => {
  assert.deepEqual(padNames().slice(0, 3), ['Kick', 'Rim', 'Snare'])
  assert.deepEqual(padNames(['Boom', '  ', undefined, 'Clap!']).slice(0, 4), ['Boom', 'Rim', 'Snare', 'Clap!'])
  assert.equal(padNames().length, 12)
})

test('mode prefs are remembered per track type and sanitized', () => {
  assert.deepEqual(parseModePrefs(null), DEFAULT_MODE_PREFS)
  const p = parseModePrefs({ modes: { instrument: 'chords', drum: 'bogus' }, keyRoot: 99, keyMode: 'major', voicing: 'ninth', strum: 'down' })
  assert.equal(p.modes.instrument, 'chords')
  assert.equal(p.modes.drum, 'pads')
  assert.equal(p.modes.sampler, 'pads')
  assert.equal(p.keyRoot, 0)
  assert.equal(p.keyMode, 'major')
  assert.equal(p.voicing, 'ninth')
  assert.equal(p.strum, 'down')
})

test('chord notes release as pairs by prefix', () => {
  const ev: string[] = []
  const h = new HeldNotes(e => ev.push(`${e.kind}${e.pitch}`))
  for (const p of diatonicChords(0, 'major', 'triad')[0]!.pitches) h.press(`chord:ptr:${p}`, p, 96)
  h.press('kb:a', 60, 96)
  h.releasePrefix('chord:ptr:')
  assert.deepEqual(ev, ['noteOn48', 'noteOn52', 'noteOn55', 'noteOn60', 'noteOff48', 'noteOff52', 'noteOff55'])
  assert.deepEqual(h.pitches(), [60])
})
