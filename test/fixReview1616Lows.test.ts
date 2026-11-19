// FIX-REVIEW-1.6.16 lows: L7 / L8 lyric words, L11 requires stamps, L12 no autosave during a Fit preview, L13 Fit Apply
// keeps clip keys, L15 onset display cap, L16 Cut to beat beat-count message.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { enablePatches } from 'immer'
import { applyLyricOp } from '../src/shared/montage/lyrics'
import { generateArrangement } from '../src/shared/montage/generate'
import { CROSSFADE_SHAPE_FEATURE, deriveRequires, KNOWN_FEATURES, VISUAL_MODULATION_FEATURE } from '../src/shared/montage/migrate'
import { planBatch } from '../src/shared/oplayer/plan'
import type { OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { barLevelsDb, fitToLength, type FitInput } from '../src/shared/music/fitToLength'
import { fitPlanCommand } from '../src/shared/music/fitToLengthApply'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { ONSETS_SHOWN, shownOnsets } from '../src/shared/music/beatEdits'
import { CUT_TO_BEAT_MAX_CHARS, runCutToBeat, tooManyBeats } from '../src/renderer/src/store/musicVideo/cutToBeatRun'

enablePatches()

const item = (i: number): MediaItem => ({
  id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800,
  durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}`
})
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const plan = (p: Project, op: string, args: Record<string, unknown>) => planBatch(p, { v: 1, label: 'ly', ops: [{ id: 'o0', op, args }] }, 'user', ctx)

test('L7: re-committing the same text keeps the word timings; a real change clears them; setWords that keeps nothing fails', () => {
  const a = applyLyricOp([], { type: 'add', t: 10, end: 14, text: 'Hi beautiful' })
  assert.ok(a.ok)
  if (!a.ok) return
  const s = applyLyricOp(a.next, { type: 'splitWords', id: 'ly1', mode: 'even' })
  assert.ok(s.ok)
  if (!s.ok) return
  const same = applyLyricOp(s.next, { type: 'set', id: 'ly1', text: '  Hi   beautiful ' })
  assert.ok(same.ok)
  if (same.ok) assert.equal(same.next[0]!.words?.length, 2)
  const changed = applyLyricOp(s.next, { type: 'set', id: 'ly1', text: 'Hi gorgeous' })
  assert.ok(changed.ok)
  if (changed.ok) assert.equal(changed.next[0]!.words, undefined)
  const outside = applyLyricOp(s.next, { type: 'setWords', id: 'ly1', words: [{ t: 30, text: 'far' }] })
  assert.equal(outside.ok, false)
})

test('L8: lyric.splitWords / lyric.setWords refuse to replace existing words unless replace is set', () => {
  let p = project()
  p.arrangement.lyrics = [{ id: 'ly1', t: 10, end: 14, text: 'Hi beautiful', source: 'manual', words: [{ t: 10, end: 12, text: 'Hi' }, { t: 12, end: 14, text: 'beautiful' }] }]
  const split = plan(p, 'lyric.splitWords', { id: 'ly1', mode: 'syllable' })
  assert.equal(split.ok, false)
  assert.match(split.errors.join(), /already has word timings/)
  assert.equal(plan(p, 'lyric.splitWords', { id: 'ly1', mode: 'syllable', replace: true }).ok, true)
  const set = plan(p, 'lyric.setWords', { id: 'ly1', wordsJson: JSON.stringify([{ t: 10, text: 'Hi' }]) })
  assert.equal(set.ok, false)
  assert.equal(plan(p, 'lyric.setWords', { id: 'ly1', wordsJson: JSON.stringify([{ t: 10, text: 'Hi' }]), replace: true }).ok, true)
  // a line without words: no flag needed; an empty list still clears
  p = project()
  p.arrangement.lyrics = [{ id: 'ly1', t: 10, end: 14, text: 'Hi beautiful', source: 'manual' }]
  assert.equal(plan(p, 'lyric.splitWords', { id: 'ly1', mode: 'even' }).ok, true)
  assert.equal(plan(p, 'lyric.setWords', { id: 'ly1', wordsJson: '[]' }).ok, true)
})

test('L11: visual modulation and equal-power crossfades stamp requires; this build knows both', () => {
  const p = project()
  assert.equal(deriveRequires(p).includes(VISUAL_MODULATION_FEATURE), false)
  assert.ok(KNOWN_FEATURES.includes(VISUAL_MODULATION_FEATURE) && KNOWN_FEATURES.includes(CROSSFADE_SHAPE_FEATURE))
  const withMod = { ...p, music: { visualModulation: [{ modulator: 'lf', layer: 'output', prop: 'opacity', depth: 0.3 }] } } as unknown as Project
  assert.ok(deriveRequires(withMod).includes(VISUAL_MODULATION_FEATURE))
  const withShape = { ...p, arrangement: { ...p.arrangement, music: [{ id: 'm1', sourceId: 'a1', in: 0, duration: 5, crossfade: 1, crossfadeShape: 'equalPower' }] } } as unknown as Project
  assert.ok(deriveRequires(withShape).includes(CROSSFADE_SHAPE_FEATURE))
})

test('L12: the session autosave skips while a Fit to length preview runs', () => {
  const src = readFileSync(new URL('../src/renderer/src/App.tsx', import.meta.url), 'utf8')
  const save = src.slice(src.indexOf('sessionSave.current = createDebouncedSave('), src.indexOf('window.api.setSession(sessionOf('))
  assert.match(save, /if \(fitPreviewRunning\(\)\) return/)
})

test('L13: Fit Apply keeps the clip\'s other keys (game metadata) on every piece', () => {
  const SR = 48000
  const BAR = 16000
  const LEN = 2000 + 24 * BAR + 8000
  const downbeats = Array.from({ length: 24 }, (_, k) => 2000 + k * BAR)
  const x = new Float32Array(LEN).map((_, n) => 0.3 * Math.sin(n / 20))
  const input: FitInput = { sampleRate: SR, lengthSamples: LEN, downbeats, chords: [{ startSample: 0, endSample: LEN, root: 0, quality: 'maj' }], barLevelsDb: barLevelsDb([x], downbeats, LEN) }
  let s: unknown = emptyMusicSection(SR)
  for (const c of [{ op: 'addTrack', id: 't1', name: 'Song' }, { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'lib1' }, sourceStart: 0, length: LEN, start: 0 } }]) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok)
    s = (r as { section: MusicSection }).section
  }
  const sec = s as MusicSection
  ;(sec.tracks[0]!.clips![0] as unknown as Record<string, unknown>).game = { event: 'boss' }
  const p = fitToLength(input, LEN - 8 * BAR)[0]!
  const cmd = fitPlanCommand(sec, 'c1', p)
  assert.ok(!('reason' in cmd))
  const adds = (cmd as { commands: Array<{ op: string; clip?: Record<string, unknown> }> }).commands.filter((c) => c.op === 'addClip')
  assert.ok(adds.length >= 2)
  for (const a of adds) assert.deepEqual(a.clip!.game, { event: 'boss' })
  const applied = applyMusicCommand(sec, cmd as never)
  assert.ok(applied.ok, applied.ok ? '' : applied.reason)
})

test('L15: the overlay draws at most ONSETS_SHOWN onsets, evenly spread', () => {
  const many = Array.from({ length: 20_000 }, (_, k) => k * 10)
  const shown = shownOnsets(many)
  assert.equal(shown.length, ONSETS_SHOWN)
  assert.equal(shown[0], 0)
  assert.equal(shown.at(-1), many.at(-1))
  assert.deepEqual(shownOnsets([1, 2, 3]), [1, 2, 3])
})

test('L16: Cut to beat says the song has too many beats instead of a generic refusal', () => {
  const beats = Array.from({ length: 60_000 }, (_, k) => k * 0.25 + 1000)
  assert.equal(runCutToBeat({ step: 1, strength: 1, tolerance: 0, scope: 'all' }, beats, 4), tooManyBeats(60_000))
  const defs = readFileSync(new URL('../src/shared/oplayer/defs.ts', import.meta.url), 'utf8')
  assert.match(defs, new RegExp(`beats: \\{ t: 'str', max: ${CUT_TO_BEAT_MAX_CHARS.toLocaleString('en-US').replace(/,/g, '_')} \\}`))
})
