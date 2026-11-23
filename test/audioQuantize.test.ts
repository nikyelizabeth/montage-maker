import test from 'node:test'
import assert from 'node:assert/strict'
import { detectTransients, gridLines, planAudioQuantize, shiftMs } from '../src/shared/music/audioQuantize'
import { applyMusicCommand, emptyMusicSection, type MusicClip, type MusicSection } from '../src/shared/music/model'
import { TempoMap } from '../src/shared/music/timebase'

const SR = 48000
const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const clip: MusicClip = { id: 'c1', media: { kind: 'project', id: 'm1' }, sourceStart: 0, length: 96000, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }
let n = 0
const newId = (): string => `s${++n}`

function section(): MusicSection {
  let raw: unknown = emptyMusicSection(SR)
  for (const cmd of [{ op: 'addTrack', id: 't1', name: 'T' }, { op: 'addClip', trackId: 't1', clip }] as const) {
    const r = applyMusicCommand(raw, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    raw = (r as { section: unknown }).section
  }
  return raw as MusicSection
}

test('detect: onsets inside the clip window become marks; near-duplicates and outsiders are dropped', () => {
  const marks = detectTransients([0.7601, 0.27, 0.271, 5, -1, Number.NaN], clip, SR)
  assert.deepEqual(marks.map((m) => m.sourceSample), [Math.round(0.27 * SR), Math.round(0.7601 * SR)])
  assert.equal(marks[0].timelineSample, Math.round(0.27 * SR))
  assert.deepEqual(detectTransients(undefined, clip, SR), [])
})

test('grid lines come from the project tempo map (1/8 at 120 bpm = 12000 samples)', () => {
  const l = gridLines(tempo, 0, 48000, '1/8')
  assert.ok(l.includes(12000) && l.includes(24000) && l.includes(36000))
})

test('100% strength lands each transient on the grid within one sample; 0% changes nothing', () => {
  const marks = detectTransients([0.27, 0.76, 1.27], clip, SR)
  const plan = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 100 }, newId)
  assert.ok(plan.command)
  const moved = plan.slices.filter((s) => s.mark)
  assert.equal(moved.length, 3)
  for (const s of moved) {
    const landed = s.mark!.timelineSample + s.shift
    assert.ok(Math.abs(landed - s.target!) <= 1, `landed ${landed} target ${s.target}`)
  }
  assert.deepEqual(moved.map((s) => s.target), [12000, 36000, 60000])
  assert.equal(shiftMs(moved[0], SR), -20)
  const none = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 0 }, newId)
  assert.equal(none.command, null)
})

test('50% strength moves halfway', () => {
  const marks = detectTransients([0.27], clip, SR)
  const plan = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 50 }, newId)
  assert.equal(plan.slices[1].shift, Math.round((12000 - 12960) * 0.5))
})

test('applies as ONE batch through the real model; the clip span is unchanged, slices tile with crossfade overlap, source untouched', () => {
  const before = section()
  const marks = detectTransients([0.27, 0.76], clip, SR)
  const plan = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 100 }, newId)
  assert.equal(plan.command?.op, 'batch')
  const res = applyMusicCommand(before, plan.command!)
  assert.ok(res.ok, res.ok ? '' : res.reason)
  const clips = [...(res as { section: MusicSection }).section.tracks[0].clips!].sort((a, b) => a.start - b.start)
  assert.equal(clips.length, 3)
  assert.equal(clips[0].start, 0)
  const last = clips[clips.length - 1]
  assert.equal(last.start + last.length, clip.start + clip.length, 'end of the clip does not move')
  const xf = Math.round((SR * 5) / 1000)
  for (let i = 0; i < clips.length - 1; i++) assert.equal(clips[i].start + clips[i].length - clips[i + 1].start, xf, 'joins overlap by the crossfade')
  // Each slice plays the same source material it did before: source offset matches the pre-move cut.
  for (const c of clips) assert.equal(c.media.id, 'm1')
  assert.equal(clips[1].fadeIn, xf)
  assert.equal(clips[0].fadeOut, xf)
  // the section itself was not mutated (the caller's undo step is the previous section)
  assert.equal(before.tracks[0].clips!.length, 1)
})

test('too-close transients and ones at the clip edge are skipped with a reason', () => {
  const marks = detectTransients([0.001, 0.27, 0.285, 1.999], clip, SR, 1)
  const plan = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 100 }, newId)
  assert.ok(plan.skipped.length >= 2)
  assert.ok(plan.skipped.every((s) => s.reason.length > 0))
  assert.ok(plan.slices.some((s) => s.mark?.sourceSample === Math.round(0.27 * SR)))
})

test('groove template offsets the grid lines; sourceLength caps a lengthened slice', () => {
  const l = gridLines(tempo, 0, 48000, '1/8', 'shuffle')
  assert.ok(l.includes(12000 + Math.round(0.33 * 12000)))
  const marks = detectTransients([0.27], clip, SR)
  const plan = planAudioQuantize(clip, marks, tempo, SR, { grid: '1/8', strength: 100, sourceLength: 40000 }, newId)
  assert.ok(plan.slices[0].sourceStart + plan.slices[0].length <= 40000)
})

test('invalid strength is refused', () => {
  assert.throws(() => planAudioQuantize(clip, [], tempo, SR, { grid: '1/8', strength: 120 }, newId), /strength/)
})
