import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { MidiClip } from '../src/shared/music/midi'
import { planStretch, stretchCommand } from '../src/shared/music/clipStretch'
import * as transpose from '../src/shared/music/transpose'
import { AUDIO_TRANSPOSE_MAX, POLYPHONIC_NOTE_EDIT, planAudioTranspose, transposeKeySigText, transposeMidiCommand, transposeMusicalKey, transposePitch } from '../src/shared/music/transpose'

const SR = 48000
const note = (id: string, pitch: number, tick = 0) => ({ id, tick, duration: 480, channel: 0, pitch, velocity: 100 })
const midiClip = (id: string, pitches: number[], extra: object = {}): MidiClip => ({ id, trackId: 'm', startTick: 0, lengthTicks: 1920, notes: pitches.map((p, i) => note(`${id}n${i}`, p, i * 480)), events: [], ...extra })

const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  if (!r.ok) throw new Error(r.reason)
  return r.section
}

const section = (): MusicSection => {
  const s = emptyMusicSection(SR)
  s.sources = [{ id: 'src', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: SR, contentHash: 'a'.repeat(64) }]
  s.tracks = [
    { id: 'a', type: 'audio', name: 'Vocal', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'c1', media: { kind: 'music', id: 'src' }, sourceStart: 0, length: 1000, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] },
    { id: 'm', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false },
  ]
  s.midi = { formatVersion: 1, clips: [midiClip('k1', [60, 64, 67], { musicalKey: { root: 0, scale: 'major' } }), midiClip('k2', [72])] }
  return s
}

test('MIDI transpose moves every note of the chosen clips as one undo batch and moves the clip key', () => {
  const s = section()
  const cmd = transposeMidiCommand(s.midi!.clips, ['k1', 'k2'], 2)
  assert.equal(cmd.op, 'batch')
  const next = apply(s, cmd)
  const k1 = next.midi!.clips.find(c => c.id === 'k1')!, k2 = next.midi!.clips.find(c => c.id === 'k2')!
  assert.deepEqual(k1.notes.map(n => n.pitch), [62, 66, 69])
  assert.deepEqual(k2.notes.map(n => n.pitch), [74])
  assert.deepEqual(k1.musicalKey, { root: 2, scale: 'major' })
  assert.deepEqual(k1.notes.map(n => [n.tick, n.duration, n.velocity]), [[0, 480, 100], [480, 480, 100], [960, 480, 100]])
  // the original section is untouched
  assert.deepEqual(s.midi!.clips[0].notes.map(n => n.pitch), [60, 64, 67])
})

test('MIDI transpose refuses out-of-range notes unless folding by octaves', () => {
  const clips = [midiClip('hi', [120, 60])]
  assert.throws(() => transposeMidiCommand(clips, ['hi'], 12), /outside the MIDI range/)
  const cmd = transposeMidiCommand(clips, ['hi'], 12, 'fold')
  assert.equal(cmd.op, 'batch')
  const put = cmd.op === 'batch' ? cmd.commands[0] : null
  assert.ok(put && put.op === 'midi' && put.command.op === 'putClip')
  assert.deepEqual(put.command.clip.notes.map(n => n.pitch), [120, 72])
  assert.equal(transposePitch(2, -5), null)
  assert.equal(transposePitch(2, -5, 'fold'), 9)
})

test('MIDI transpose refuses drum clips, stale selections and non-whole intervals', () => {
  const clips = [midiClip('d', [36], { drumPatternId: 'p1' }), midiClip('k', [60])]
  assert.throws(() => transposeMidiCommand(clips, ['d'], 1), /Drum clips/)
  assert.throws(() => transposeMidiCommand(clips, ['gone'], 1), /selection changed/)
  assert.throws(() => transposeMidiCommand(clips, [], 1), /Select MIDI clips/)
  assert.throws(() => transposeMidiCommand(clips, ['k'], 0.5), /whole number/)
  assert.throws(() => transposeMidiCommand(clips, ['k'], 49), /whole number/)
})

test('key helpers move the root and keep the scale / rest of the text', () => {
  assert.deepEqual(transposeMusicalKey({ root: 11, scale: 'dorian' }, 2), { root: 1, scale: 'dorian' })
  assert.deepEqual(transposeMusicalKey({ root: 0, scale: 'major' }, -1), { root: 11, scale: 'major' })
  assert.equal(transposeKeySigText('Am', 3), 'Cm')
  assert.equal(transposeKeySigText('Bb major', 2), 'C major')
  assert.equal(transposeKeySigText('F# dorian', -1), 'F dorian')
  assert.equal(transposeKeySigText('Ebm', 1), 'Em')
  assert.equal(transposeKeySigText('nonsense', 1), null)
  assert.equal(transposeKeySigText(null, 1), null)
})

test('audio transpose is a whole-clip pitch change through the existing stretch plan', () => {
  const s = section()
  const r = planAudioTranspose(s, 'c1', 3)
  assert.ok(r.ok)
  assert.equal(r.plan.stretch.semitones, 3)
  assert.equal(r.plan.stretch.ratio, 1)
  assert.equal(r.plan.reset, false)
  // identical to asking the stretch path directly for +3 semitones (same cache key = same render)
  const direct = planStretch(s, 'c1', { ratio: 1, semitones: 3, quality: r.plan.stretch.quality })
  assert.ok(direct.ok)
  assert.equal(r.plan.stretch.key, direct.plan.stretch.key)
  // apply the render result, then transpose again: intervals add up and timing settings are kept
  const made = { id: 'out', ref: 'C:\\o.wav', name: 'o', duration: 1, channels: 2, sampleRate: SR, contentHash: 'b'.repeat(64) }
  const cmd = stretchCommand(r.plan, made)
  assert.ok(!('reason' in cmd))
  const s2 = apply(s, cmd as MusicCommand)
  const r2 = planAudioTranspose(s2, 'c1', -3)
  assert.ok(r2.ok)
  assert.equal(r2.plan.reset, true, 'back to 0 semitones and ratio 1 = original audio, nothing rendered')
})

test('audio transpose refuses beyond the stretch limit, non-audio clips and fractional steps', () => {
  const s = section()
  const over = planAudioTranspose(s, 'c1', AUDIO_TRANSPOSE_MAX + 1)
  assert.equal(over.ok, false)
  assert.equal(planAudioTranspose(s, 'k1', 2).ok, false)
  assert.equal(planAudioTranspose(s, 'c1', 1.5).ok, false)
})

test('no polyphonic note-in-chord editing path exists', () => {
  assert.equal(POLYPHONIC_NOTE_EDIT, false)
  const names = Object.keys(transpose).join(' ')
  assert.doesNotMatch(names, /polyphonicNote|chordNote|editNoteInChord/i)
})

test('Transpose… is registered for Ctrl K (R14-transpose-b)', async () => {
  const { commandById } = await import('../src/shared/commands')
  const c = commandById('music.transpose')
  assert.ok(c)
  assert.equal(c.label, 'Transpose…')
  assert.ok(c.needs?.includes('studio:music+combined'))
})
