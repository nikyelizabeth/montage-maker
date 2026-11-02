import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, Scene, TextScript } from '../src/shared/montage/model'
import { partSpans } from '../src/shared/parts'
import { advancedSchedule, cueAt, DEFAULT_STYLE, fitScript, placeTexts, scheduleOccurrences, scriptCues, scriptReport, splitScript, textAlpha, textWork } from '../src/shared/montage/text'
import { trackRows } from '../src/shared/montage/textTrack'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import { isAdvancedMode, setAdvancedMode } from '../src/renderer/src/store/editorMode'

// Spec §23: shared behaviour of text across modes, windows, exports and the estimator.

const FPS = 30
const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720' as const }

function montage(n: number, len: number, texts: TextScript[] = []): Arrangement {
  const scenes: Scene[] = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, start: i * len, duration: len, layout: { kind: 'custom', rects: [] }, panels: [] }))
  return { scenes, duration: n * len, mediaDuration: n * len, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: false, texts }
}

const text = (id: string, over: Partial<TextScript> = {}): TextScript => ({
  id,
  name: id,
  kind: 'script',
  target: 'frame',
  start: 0,
  x: 0.1,
  y: 0.7,
  w: 0.8,
  h: 0.2,
  blocks: Array.from({ length: 10 }, (_, i) => ({ id: `b${i + 1}`, text: `block ${i + 1}` })),
  perBlock: 3,
  gap: 0,
  style: DEFAULT_STYLE,
  ...over
})

test('one timing model: the export placement and the timeline band use the cues of scriptCues', () => {
  const sc = text('S', { start: 1, fadeIn: 1, fadeOut: 1 })
  const rep = text('R', { kind: 'title', blocks: [{ id: 'b1', text: 'Hi' }], schedule: { mode: 'seconds', every: 7, duration: 2 } })
  const a = montage(5, 4, [sc, rep])
  const placed = placeTexts({ render, arrangement: a })
  const cuesOf = (t: TextScript): [number, number, number][] => scriptCues(t, a, FPS).map((c) => [c.block, c.f0, c.f1])
  assert.deepEqual(placed.filter((p) => p.script.id === 'S').flatMap((p) => p.cues.map((c) => [c.block, c.f0, c.f1])), cuesOf(sc))
  assert.deepEqual(placed.filter((p) => p.script.id === 'R').flatMap((p) => p.cues.map((c) => [c.block, c.f0, c.f1])), cuesOf(rep))
  const rows = trackRows(a, FPS, new Set(['S']))
  const band = rows.find((r) => r.text === 'S' && r.sub)!
  assert.deepEqual(band.items.map((i) => [i.block, i.f0, i.f1]), cuesOf(sc))
})

test('equal parts: a part starting inside a block and inside its fade continues the script, never restarts it', () => {
  // Blocks of 3 s from 0 s; a 20 s montage in 2 parts: the boundary (10 s) falls 1 s into block 4, inside its 1.5 s fade-in.
  const sc = text('S', { fadeIn: 1.5, fadeOut: 0.5 })
  const a = montage(5, 4, [sc])
  const [, second] = partSpans(0, Math.round(a.duration * FPS), 2)
  assert.equal(second.f0, 300)
  // The export lays the texts over the whole montage, then cuts the part's frames out of it.
  const pt = placeTexts({ render, arrangement: a })[0]
  const c = cueAt(pt.cues, second.f0)!
  assert.equal(c.block, 3, 'the part starts in block 4, not block 1')
  assert.deepEqual([c.f0, c.f1], [270, 360])
  const k = second.f0 - c.f0
  const alpha = textAlpha(sc, k, c.f1 - c.f0, FPS)
  assert.ok(alpha > 0 && alpha < 1, 'mid-fade at the part’s first frame')
  assert.notEqual(alpha, textAlpha(sc, 0, c.f1 - c.f0, FPS), 'the fade does not start again at the part')
  // The part's blocks are the montage's blocks in that window, in order.
  const inPart = pt.cues.filter((x) => x.f1 > second.f0 && x.f0 < second.f1).map((x) => x.block)
  assert.deepEqual(inPart, [3, 4, 5, 6])
})

test('a From/To range or a part does not restart a repeating rule: appearances keep the montage’s times', () => {
  const rep = text('R', { kind: 'title', blocks: [{ id: 'b1', text: 'Hi' }], schedule: { mode: 'seconds', every: 7, duration: 2 } })
  const a = montage(6, 4, [rep])
  const starts = scheduleOccurrences(rep, a, FPS).map((o) => o.f0)
  assert.deepEqual(starts, [0, 210, 420, 630])
  const parts = partSpans(0, a.duration * FPS, 3)
  // Part 2 is frames 240..480 (8–16 s): the appearance at 7 s runs on into it, the next is at 14 s; none at the part's start.
  const p2 = parts[1]
  assert.deepEqual([p2.f0, p2.f1], [240, 480])
  const pt = placeTexts({ render, arrangement: a })[0]
  const shown = pt.cues.filter((x) => x.f1 > p2.f0 && x.f0 < p2.f1).map((x) => [x.f0, x.f1])
  assert.deepEqual(shown, [
    [210, 270],
    [420, 480]
  ])
  assert.equal(cueAt(pt.cues, p2.f0)?.f0, 210, 'the part opens on the last second of the 7 s appearance')
  assert.equal(pt.cues.some((x) => x.f0 === p2.f0), false)
})

test('estimator: text images, area × frames, scrolling twice, one overlay step per placed text', () => {
  const still = text('A', { start: 0 })
  const roll = text('B', { kind: 'title', blocks: [{ id: 'b1', text: 'Credits\nline\nline' }], scroll: 'up', perBlock: 10 })
  const a = montage(5, 4, [still, roll])
  const placed = placeTexts({ render, arrangement: a })
  const w = textWork(placed)
  assert.equal(w.chains, 2)
  // 7 blocks of the script fit in 20 s (3 s each), plus the scrolling title's one.
  assert.equal(w.images, 7 + 1)
  const area = (i: number): number => placed[i].box.w * placed[i].box.h
  const span = (i: number): number => placed[i].cues.at(-1)!.f1 - placed[i].cues[0].f0
  assert.ok(Math.abs(w.mpf - (area(0) * span(0) + 2 * area(1) * span(1)) / 1e6) < 1e-9)
  assert.deepEqual(textWork([]), { images: 0, mpf: 0, chains: 0 })
  // A hidden text isn't placed, so it costs nothing.
  const hidden = placeTexts({ render, arrangement: montage(5, 4, [{ ...still, hidden: true }]) })
  assert.deepEqual(textWork(hidden), { images: 0, mpf: 0, chains: 0 })
})

test('a part boundary exactly on a block start or end: the part opens on that block, at its first frame', () => {
  const sc = text('S', { fadeIn: 0.5 })
  const a = montage(3, 4, [sc])
  // 12 s in 4 parts: boundaries at 3, 6, 9 s, each exactly where a 3 s block starts (and the previous ends).
  const pt = placeTexts({ render, arrangement: a })[0]
  for (const part of partSpans(0, a.duration * FPS, 4).slice(1)) {
    const c = cueAt(pt.cues, part.f0)!
    assert.equal(c.f0, part.f0)
    assert.equal(c.block, part.f0 / (3 * FPS))
    assert.equal(textAlpha(sc, part.f0 - c.f0, c.f1 - c.f0, FPS), 0, 'a block starting at the boundary fades in from its own start')
    assert.equal(cueAt(pt.cues, part.f0 - 1)!.block, c.block - 1, 'the previous part ends on the previous block')
  }
})

test('estimator: a title card lengthens the montage the export encodes', async () => {
  const { insertCard } = await import('../src/shared/montage/text')
  const a = montage(3, 4)
  insertCard(a, 0, 3, '#000000', FPS)
  assert.equal(a.duration, 15)
  assert.ok(a.scenes[0].card)
})

test('long scripts stay bounded: splitting, timing, fitting and the report of 10,000 blocks', () => {
  const source = Array.from({ length: 10000 }, (_, i) => `Line number ${i + 1} of the script.`).join('\n')
  const t0 = performance.now()
  const parts = splitScript(source, 'lines')
  assert.equal(parts.length, 10000)
  const big = text('S', { blocks: parts.map((p, i) => ({ id: `b${i + 1}`, text: p })), perBlock: 0.5, fit: { mode: 'range' } })
  const a = montage(100, 60, [big])
  const cues = scriptCues(big, a, FPS)
  assert.equal(cues.length, 10000)
  fitScript(big, a, FPS)
  scriptReport(big, a, FPS)
  placeTexts({ render, arrangement: a })
  assert.ok(performance.now() - t0 < 1500, `took ${Math.round(performance.now() - t0)} ms`)
})

test('Quick Mode: Advanced-only repeat settings are recognised (shown, not edited) and switching modes leaves the project alone', () => {
  assert.equal(advancedSchedule(undefined), false)
  assert.equal(advancedSchedule({ mode: 'scenes', every: 5, duration: 3 }), false)
  assert.equal(advancedSchedule({ mode: 'seconds', every: 10 }), false)
  assert.equal(advancedSchedule({ mode: 'whole' }), true)
  assert.equal(advancedSchedule({ mode: 'once', atScene: 's1' }), true)
  assert.equal(advancedSchedule({ mode: 'scenes', every: 5, from: 4 }), true)
  assert.equal(advancedSchedule({ mode: 'scenes', every: 5, count: 3 }), true)
  assert.equal(advancedSchedule({ mode: 'seconds', every: 5, overrides: { n2: { skip: true } } }), true)
  // The mode is an interface setting: flipping it touches no project data.
  const rep = text('R', { schedule: { mode: 'scenes', every: 2, overrides: { s2: { shift: 1 } } }, fit: { mode: 'scenes', from: 2 }, x: 0.33 })
  const a = montage(4, 4, [rep])
  const before = JSON.stringify(a)
  setAdvancedMode(false)
  assert.equal(isAdvancedMode(), false)
  setAdvancedMode(true)
  assert.equal(JSON.stringify(a), before)
})
