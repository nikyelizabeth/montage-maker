import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Recipe, Scene, TextSchedule, TextScript } from '../src/shared/montage/model'
import {
  DEFAULT_STYLE,
  insertCard,
  orphanOverrides,
  overrideOccurrence,
  placeTexts,
  scheduleOccurrences,
  scheduledParts,
  scriptCues
} from '../src/shared/montage/text'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FPS = 30
const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720' as const }

/** `n` plain scenes of `len` seconds each (frame texts need no panels). */
function montage(n: number, len: number): Arrangement {
  const scenes: Scene[] = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, start: i * len, duration: len, layout: { kind: 'custom', rects: [] }, panels: [] }))
  return { scenes, duration: n * len, mediaDuration: n * len, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: false }
}

const caption = (schedule: TextSchedule | undefined, over: Partial<TextScript> = {}): TextScript => ({
  id: 'T1',
  name: 'c',
  kind: 'title',
  target: 'frame',
  start: 0,
  x: 0.1,
  y: 0.7,
  w: 0.8,
  h: 0.2,
  blocks: [{ id: 'b1', text: 'Hello' }],
  perBlock: 2,
  gap: 0,
  style: DEFAULT_STYLE,
  ...(schedule ? { schedule } : {}),
  ...over
})

const spans = (s: TextScript, a: Arrangement): [string, number, number][] => scheduleOccurrences(s, a, FPS).filter((o) => !o.skipped).map((o) => [o.id, o.f0, o.f1])

test('every 5 original scenes for 3 s: starts at those scenes, the block held for the whole appearance', () => {
  const a = montage(20, 4)
  const s = caption({ mode: 'scenes', every: 5, duration: 3 })
  assert.deepEqual(spans(s, a), [
    ['s0', 0, 90],
    ['s5', 600, 690],
    ['s10', 1200, 1290],
    ['s15', 1800, 1890]
  ])
  assert.deepEqual(scriptCues(s, a, FPS), [
    { block: 0, f0: 0, f1: 90 },
    { block: 0, f0: 600, f1: 690 },
    { block: 0, f0: 1200, f1: 1290 },
    { block: 0, f0: 1800, f1: 1890 }
  ])
  // Offset skips scenes; count limits.
  assert.deepEqual(spans(caption({ mode: 'scenes', every: 5, duration: 3, offset: 2, count: 2 }), a).map((x) => x[0]), ['s2', 's7'])
})

test('every 30 s for 4 s; a gap interval counts from the end of each appearance', () => {
  const a = montage(20, 4) // 80 s
  assert.deepEqual(spans(caption({ mode: 'seconds', every: 30, duration: 4 }), a), [
    ['n1', 0, 120],
    ['n2', 900, 1020],
    ['n3', 1800, 1920]
  ])
  assert.deepEqual(
    spans(caption({ mode: 'seconds', every: 10, duration: 4, measure: 'gap', count: 3 }), a).map((x) => x[1]),
    [0, 420, 840]
  )
  // No interval: nothing (never an endless loop).
  assert.deepEqual(spans(caption({ mode: 'seconds', every: 0, duration: 4 }), a), [])
})

test('range limits and first offset; the last appearance is cut at the range end', () => {
  const a = montage(20, 4)
  assert.deepEqual(spans(caption({ mode: 'seconds', every: 30, duration: 15, from: 10, to: 50 }), a), [
    ['n1', 300, 750],
    ['n2', 1200, 1500]
  ])
  assert.deepEqual(spans(caption({ mode: 'once', offset: 5, from: 10, duration: 2 }), a), [['once', 450, 510]])
  assert.deepEqual(spans(caption({ mode: 'once', atScene: 's3', duration: 2 }), a), [['once', 360, 420]])
  assert.deepEqual(spans(caption({ mode: 'once', atScene: 'gone' }), a), [])
})

test('overlaps: trimmed to the next appearance by default, or kept in separate lanes when allowed', () => {
  const a = montage(5, 4) // 20 s
  const trim = caption({ mode: 'seconds', every: 2, duration: 3, count: 3 })
  assert.deepEqual(spans(trim, a), [
    ['n1', 0, 60],
    ['n2', 60, 120],
    ['n3', 120, 210]
  ])
  const allow = caption({ mode: 'seconds', every: 2, duration: 3, count: 3, overlap: 'allow' })
  assert.deepEqual(spans(allow, a), [
    ['n1', 0, 90],
    ['n2', 60, 150],
    ['n3', 120, 210]
  ])
  const placed = placeTexts({ render, arrangement: { ...a, texts: [allow] } })
  assert.equal(placed.length, 2)
  assert.deepEqual(placed.map((p) => p.key), ['0', '0_1'])
  assert.deepEqual(placed[0].cues.map((c) => [c.f0, c.f1]), [[0, 90], [120, 210]])
  assert.deepEqual(placed[1].cues.map((c) => [c.f0, c.f1]), [[60, 150]])
  // Trimmed appearances share one placed text.
  assert.equal(placeTexts({ render, arrangement: { ...a, texts: [trim] } }).length, 1)
})

test('only original scenes count: title cards never become appearance anchors', () => {
  const a = montage(6, 4)
  insertCard(a, 2, 3, '#000000', FPS)
  const s = caption({ mode: 'scenes', every: 2, duration: 1 })
  const occ = scheduleOccurrences(s, a, FPS)
  assert.deepEqual(occ.map((o) => o.id), ['s0', 's2', 's4'])
  // s2 starts after the 3 s card.
  assert.equal(occ[1].f0, (8 + 3) * FPS)
})

test('a script plays through each appearance; continuous loops it; whole keeps it up', () => {
  const a = montage(5, 4)
  const three = { blocks: [{ id: 'b1', text: 'a' }, { id: 'b2', text: 'b' }, { id: 'b3', text: 'c' }], perBlock: 1, gap: 0.5 }
  assert.deepEqual(
    scriptCues(caption({ mode: 'once', duration: 5 }, three), a, FPS).map((c) => [c.block, c.f0, c.f1]),
    [[0, 0, 30], [1, 45, 75], [2, 90, 150]]
  )
  // Without a duration: one play of the script.
  assert.deepEqual(spans(caption({ mode: 'once' }, three), a), [['once', 0, 120]])
  const loop = scriptCues(caption({ mode: 'continuous', from: 2, to: 8 }, three), a, FPS)
  assert.equal(loop[0].f0, 60)
  assert.equal(loop[loop.length - 1].f1, 225)
  assert.equal(loop.length, 4)
  assert.deepEqual(scriptCues(caption({ mode: 'whole' }), a, FPS), [{ block: 0, f0: 0, f1: 600 }])
})

test('occurrence overrides: skip, shift, own length and wording, reset; ids survive scene edits', () => {
  const a = montage(20, 4)
  let s = caption({ mode: 'scenes', every: 5, duration: 3 })
  s = overrideOccurrence(s, 's5', { skip: true })
  s = overrideOccurrence(s, 's10', { shift: 1, duration: 2, text: { b1: 'Changed' } })
  assert.deepEqual(spans(s, a), [
    ['s0', 0, 90],
    ['s10', 1230, 1290],
    ['s15', 1800, 1890]
  ])
  const placed = placeTexts({ render, arrangement: { ...a, texts: [s] } })
  assert.equal(placed.length, 2)
  const own = placed.find((p) => p.script.blocks[0].text === 'Changed')!
  assert.deepEqual(own.cues, [{ block: 0, f0: 1230, f1: 1290 }])
  assert.equal(s.blocks[0].text, 'Hello') // the text itself is unchanged
  // Reset one, clear a field of another.
  s = overrideOccurrence(s, 's5', null)
  assert.equal(s.schedule!.overrides!.s5, undefined)
  s = overrideOccurrence(s, 's10', { shift: undefined, duration: undefined, text: undefined })
  assert.equal(s.schedule!.overrides, undefined)
  // Removing scene s5 re-anchors the rule; its override is reported, not moved elsewhere.
  s = overrideOccurrence(s, 's5', { skip: true })
  const b = { ...a, scenes: a.scenes.filter((x) => x.id !== 's5') }
  assert.deepEqual(scheduleOccurrences(s, b, FPS).map((o) => o.id), ['s0', 's6', 's11', 's16'])
  assert.deepEqual(orphanOverrides(s, b, FPS), ['s5'])
  assert.deepEqual(orphanOverrides(s, a, FPS), [])
})

test('panel texts show only in scenes that have the panel, in each scene\'s own panel box', () => {
  const media: MediaItem[] = Array.from({ length: 24 }, (_, i) => ({ id: `m${i}`, path: `C:/m/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [] }))
  const r: Recipe = { media, audio: [], render: { ...render, layout: 4, photoDuration: 2 }, panels: normalizePanels([], 8), seed: 5 }
  const base = generateArrangement(r).scenes[0]
  assert.ok(base.panels.some((p) => p.index === 1) && base.panels.length >= 2)
  // Three 4 s scenes: the panel is missing from the second and sits in another place in the third.
  const a = montage(3, 4)
  a.scenes = a.scenes.map((x, i) => ({
    ...x,
    layout: base.layout,
    panels: i === 1 ? base.panels.filter((p) => p.index !== 1) : i === 2 ? [...base.panels].reverse() : base.panels
  }))
  const s = caption({ mode: 'whole' }, { target: 'panel', panel: 1 })
  assert.deepEqual(scheduledParts(s, a, FPS).map((p) => p.scene!.id), ['s0', 's2'])
  assert.deepEqual(scriptCues(s, a, FPS), [
    { block: 0, f0: 0, f1: 120 },
    { block: 0, f0: 240, f1: 360 }
  ])
  const placed = placeTexts({ render: r.render, arrangement: { ...a, texts: [s] } })
  assert.equal(placed.length, 2)
  assert.deepEqual(placed.map((p) => p.key), ['0', '0_1'])
  assert.notDeepEqual(placed[0].clip, placed[1].clip)
  assert.deepEqual(placed[1].cues, [{ block: 0, f0: 240, f1: 360 }])
})

test('compatibility: texts without a schedule, and scene texts with one, keep their old timing', () => {
  const a = montage(5, 4)
  const plain = caption(undefined, { start: 1, span: 3 })
  assert.deepEqual(scriptCues(plain, a, FPS), [{ block: 0, f0: 30, f1: 90 }])
  const inScene = caption({ mode: 'seconds', every: 1 }, { scene: 's2', start: 0 })
  assert.deepEqual(scheduleOccurrences(inScene, a, FPS), [])
  assert.deepEqual(scriptCues(inScene, a, FPS), [{ block: 0, f0: 240, f1: 300 }])
  assert.deepEqual(placeTexts({ render, arrangement: { ...a, texts: [plain] } }).map((p) => p.key), ['0'])
})

test('inserting a title card moves a repeating text\'s time range with what it covers', () => {
  const a = montage(5, 4)
  a.texts = [caption({ mode: 'seconds', every: 2, from: 8, to: 16 })]
  insertCard(a, 1, 2, '#000000', FPS)
  assert.deepEqual([a.texts[0].schedule!.from, a.texts[0].schedule!.to], [10, 18])
})
