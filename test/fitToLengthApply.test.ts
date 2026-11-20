import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barLevelsDb, fitToLength, renderFit, rescalePlan, type FitChord, type FitInput } from '../src/shared/music/fitToLength'
import { FIT_UNDO_LABEL, fitInputForRange, fitPlanCommand } from '../src/shared/music/fitToLengthApply'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { clipSourceFadeFields } from '../src/shared/audioGraph'
import { fadeGainAt } from '../src/shared/music/clipGain'

// Same sample layout as fitToLength.test.ts (16000-sample bars, 2000-sample pickup, 24 bars, chords C C F C F C per
// 4-bar phrase), labelled 48 kHz because the music section only accepts project rates.
const SR = 48000
const BAR = 16000
const PICKUP = 2000
const LEN = PICKUP + 24 * BAR + 8000
const ROOTS = [0, 0, 5, 0, 5, 0]
const downbeats = Array.from({ length: 24 }, (_, k) => PICKUP + k * BAR)
const chords: FitChord[] = ROOTS.map((root, p) => ({ startSample: p === 0 ? 0 : PICKUP + p * 4 * BAR, endSample: p === 5 ? LEN : PICKUP + (p + 1) * 4 * BAR, root, quality: 'maj' }))
const x = new Float32Array(LEN)
{
  let ph = 0
  for (let n = 0; n < LEN; n++) {
    const c = chords.find((s) => n >= s.startSample && n < s.endSample)!
    x[n] = 0.3 * Math.sin(ph) + (n % 4000 < 20 ? 0.5 : 0)
    ph += (2 * Math.PI * 261.63 * Math.pow(2, c.root! / 12)) / SR
  }
}
const full: FitInput = { sampleRate: SR, lengthSamples: LEN, downbeats, chords, barLevelsDb: barLevelsDb([x], downbeats, LEN) }

function section(sourceStart: number, length: number, start: number): MusicSection {
  let s: unknown = emptyMusicSection(SR)
  const cmds = [
    { op: 'addTrack', id: 't1', name: 'Song' },
    { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'lib1' }, sourceStart, length, start } }
  ] as const
  for (const c of cmds) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    s = r.section
  }
  return s as MusicSection
}

/** Mixes the track's clips the way the graph hands them to the engine (clipSourceFadeFields + fadeGainAt). */
function renderTrack(s: MusicSection, from: number, length: number): Float32Array {
  const out = new Float32Array(length)
  for (const c of s.tracks[0].clips ?? []) {
    const f = clipSourceFadeFields(c)
    for (let k = 0; k < c.length; k++) {
      const o = c.start + k - from
      if (o >= 0 && o < length) out[o] += x[c.sourceStart + k] * fadeGainAt(k, c.length, f.fadeIn ?? 0, f.fadeOut ?? 0, f.fadeInShape, f.fadeOutShape)
    }
  }
  return out
}

test('a plan replaces the clip by equal-power pieces in one batch; the pieces play exactly the reference render', () => {
  const s = section(0, LEN, 5 * SR)
  const plan = fitToLength(full, LEN - 8 * BAR)[0]
  assert.equal(plan.ending, 'exact')
  const cmd = fitPlanCommand(s, 'c1', plan)
  assert.ok(!('reason' in cmd))
  assert.equal(cmd.op, 'batch')
  assert.equal(cmd.op === 'batch' && cmd.label, FIT_UNDO_LABEL)
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  const clips = r.section.tracks[0].clips ?? []
  assert.equal(clips.length, plan.seams.length + 1)
  assert.ok(!clips.some((c) => c.id === 'c1'))
  for (let i = 1; i < clips.length; i++) {
    assert.equal(clips[i].fadeInShape, 'equalPower')
    assert.equal(clips[i - 1].fadeOutShape, 'equalPower')
    assert.equal(clips[i].start, clips[i - 1].start + clips[i - 1].length - plan.crossfade)
  }
  assert.equal(clips[0].start, 5 * SR)
  const last = clips[clips.length - 1]
  assert.equal(last.start + last.length - 5 * SR, plan.targetSamples)
  assert.deepEqual(renderTrack(r.section, 5 * SR, plan.targetSamples), renderFit([x], plan)[0])
  // One undo step: the batch is one command, so the section before it is the whole undo.
  assert.deepEqual(s.tracks[0].clips?.map((c) => c.id), ['c1'])
})

test('a trimmed clip is planned within its own range and keeps its source offset', () => {
  const from = PICKUP + 4 * BAR - 1000
  const to = LEN - 2 * BAR
  const s = section(from, to - from, 0)
  const inp = fitInputForRange(full, from, to)
  assert.equal(inp.lengthSamples, to - from)
  assert.ok(inp.downbeats.every((d) => d >= 0 && d < to - from))
  const plan = fitToLength(inp, inp.lengthSamples - 8 * BAR)[0]
  assert.ok(plan.seams.length >= 1)
  const cmd = fitPlanCommand(s, 'c1', plan)
  assert.ok(!('reason' in cmd))
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok)
  const clips = r.section.tracks[0].clips ?? []
  assert.equal(clips[0].sourceStart, from)
  const ref = renderFit([x.subarray(from, to)], plan)[0]
  assert.deepEqual(renderTrack(r.section, 0, plan.targetSamples), ref)
})

test('rescalePlan: a 44.1 kHz plan applies to a 48 kHz section with the same seams (±1 sample)', () => {
  const k = 44100 / SR
  const r = (s: number): number => Math.round(s * k)
  const len44 = r(LEN)
  const in44: FitInput = {
    sampleRate: 44100,
    lengthSamples: len44,
    downbeats: downbeats.map(r),
    chords: chords.map((c) => ({ ...c, startSample: r(c.startSample), endSample: r(c.endSample) })),
    barLevelsDb: full.barLevelsDb
  }
  const plan44 = fitToLength(in44, r(LEN - 8 * BAR))[0]
  assert.ok(plan44.seams.length >= 1)
  const plan48 = rescalePlan(plan44, SR, LEN)
  assert.ok(plan48)
  assert.equal(plan48.sampleRate, SR)
  assert.equal(plan48.sourceLength, LEN)
  assert.ok(Math.abs(plan48.crossfade / SR - plan44.crossfade / 44100) <= 1 / SR)
  plan48.seams.forEach((s, i) => {
    // Each seam lands on the 48 kHz bar start it came from.
    assert.ok(downbeats.some((d) => Math.abs(d - s.out) <= 1), `out ${s.out}`)
    assert.ok(downbeats.some((d) => Math.abs(d - s.in) <= 1), `in ${s.in}`)
    assert.ok(Math.abs(s.out - plan44.seams[i].out / k) <= 1)
  })
  assert.equal(plan48.ending, 'exact')
  const s = section(0, LEN, 0)
  assert.match((fitPlanCommand(s, 'c1', plan44) as { reason: string }).reason, /sample rate/)
  const cmd = fitPlanCommand(s, 'c1', plan48)
  assert.ok(!('reason' in cmd), 'reason' in cmd ? cmd.reason : '')
  const res = applyMusicCommand(s, cmd)
  assert.ok(res.ok)
  const out = res.section.tracks[0].clips ?? []
  assert.equal(out.length, plan48.seams.length + 1)
  assert.deepEqual(renderTrack(res.section, 0, plan48.targetSamples), renderFit([x], plan48)[0])
  // Same rate and length: unchanged object; a bad rate: null.
  assert.equal(rescalePlan(plan48, SR), plan48)
  assert.equal(rescalePlan(plan48, 0), null)
})

test('refusals: missing clip, other sample rate, changed clip, stretched clip; a refused batch changes nothing', () => {
  const s = section(0, LEN, 0)
  const plan = fitToLength(full, LEN - 8 * BAR)[0]
  assert.match((fitPlanCommand(s, 'nope', plan) as { reason: string }).reason, /no longer/)
  assert.match((fitPlanCommand(s, 'c1', { ...plan, sampleRate: 44100 }) as { reason: string }).reason, /sample rate/)
  assert.match((fitPlanCommand(s, 'c1', { ...plan, sourceLength: LEN - 1 }) as { reason: string }).reason, /changed/)
  const stretched = structuredClone(s)
  ;(stretched.tracks[0].clips![0] as Record<string, unknown>).gainEnv = [{ at: 0, db: 0 }]
  assert.match((fitPlanCommand(stretched, 'c1', plan) as { reason: string }).reason, /plain clips/)
  const bad = applyMusicCommand(s, { op: 'batch', label: FIT_UNDO_LABEL, commands: [{ op: 'removeClip', id: 'c1' }, { op: 'removeClip', id: 'c1' }] })
  assert.equal(bad.ok, false)
})
