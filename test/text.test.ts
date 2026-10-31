import assert from 'node:assert/strict'
import { test } from 'node:test'
import { settleEdits } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Layer, Recipe, TextScript } from '../src/shared/montage/model'
import {
  blockSeconds,
  cueAt,
  DEFAULT_STYLE,
  insertCard,
  outsideTitleSafe,
  parseSrt,
  placeTexts,
  removeCard,
  scriptCues,
  setCardDuration,
  splitScript,
  textAlpha
} from '../src/shared/montage/text'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30

const item = (id: string): MediaItem => ({
  id,
  path: `C:/m/${id}.jpg`,
  name: id,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function project(texts: TextScript[] = [], over: Partial<Recipe['render']> = {}): Project {
  const media = Array.from({ length: 40 }, (_, i) => item(`m${i}`))
  const r: Recipe = { media, audio: [], render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720', layout: 4, photoDuration: 2, ...over }, panels: normalizePanels([], 8), seed: 5 }
  const a = generateArrangement(r)
  return { version: 4, ...r, arrangement: { ...a, ...(texts.length ? { texts } : {}) } } as Project
}

const script = (over: Partial<TextScript> = {}): TextScript => ({
  id: 'T1',
  name: 's',
  kind: 'script',
  target: 'frame',
  start: 0,
  x: 0.1,
  y: 0.7,
  w: 0.8,
  h: 0.2,
  blocks: [
    { id: 'b1', text: 'one' },
    { id: 'b2', text: 'two words' },
    { id: 'b3', text: 'three' }
  ],
  perBlock: 1,
  gap: 0.5,
  style: DEFAULT_STYLE,
  ...over
})

test('block length: its own, else per block, longer when reading speed asks', () => {
  const s = script()
  assert.equal(blockSeconds(s, { id: 'x', text: 'a b c' }), 1)
  assert.equal(blockSeconds(s, { id: 'x', text: 'a', duration: 2.5 }), 2.5)
  assert.equal(blockSeconds({ ...s, reading: 120 }, { id: 'x', text: 'one two three four five six' }), 3)
  assert.equal(blockSeconds({ ...s, reading: 120 }, { id: 'x', text: 'one' }), 1)
})

test('script cues: blocks in order with gaps, whole frames, repeats and loops from the rule', () => {
  const p = project()
  const a = p.arrangement
  const total = Math.round(a.duration * FPS)
  assert.deepEqual(scriptCues(script(), a, FPS), [
    { block: 0, f0: 0, f1: 30 },
    { block: 1, f0: 45, f1: 75 },
    { block: 2, f0: 90, f1: 120 }
  ])
  const twice = scriptCues(script({ repeat: 2, start: 1 }), a, FPS)
  assert.equal(twice.length, 6)
  assert.deepEqual(twice[3], { block: 0, f0: 30 + 135, f1: 30 + 165 })
  const loop = scriptCues(script({ loop: true }), a, FPS)
  assert.ok(loop.length > 6)
  assert.ok(loop.every((c) => c.f1 <= total))
  assert.equal(loop.at(-1)!.f1 <= total, true)
  const span = scriptCues(script({ loop: true, span: 5 }), a, FPS)
  assert.equal(Math.max(...span.map((c) => c.f1)), 150)
  // A block stops at the end of the window.
  assert.deepEqual(scriptCues(script({ start: 0, span: 0.5 }), a, FPS), [{ block: 0, f0: 0, f1: 15 }])
  assert.equal(cueAt(twice, 30 + 140)?.block, 0)
  assert.equal(cueAt(twice, 30 + 30), null)
})

test('subtitle files: times kept, tags dropped, bad entries skipped, overlaps handed over', () => {
  const srt = '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>Hello</i>\r\nthere\r\n\r\n2\r\n00:00:02.000 --> 00:00:03,000\r\nNext\r\n\r\n3\r\nbroken\r\n\r\n4\r\n00:00:05,000 --> 00:00:04,000\r\nbackwards\r\n'
  const r = parseSrt(srt)
  assert.equal(r.skipped, 2)
  assert.deepEqual(r.blocks, [
    { text: 'Hello\nthere', at: 1, duration: 1.5 },
    { text: 'Next', at: 2, duration: 1 }
  ])
  const p = project()
  const cues = scriptCues(script({ blocks: r.blocks.map((b, i) => ({ ...b, id: `b${i}` })), gap: 0 }), p.arrangement, FPS)
  assert.deepEqual(cues, [
    { block: 0, f0: 30, f1: 60 },
    { block: 1, f0: 60, f1: 90 }
  ])
})

test('splitting a script', () => {
  const text = 'First line.\nSecond line! Still second.\n\nNew paragraph here'
  assert.deepEqual(splitScript(text, 'lines'), ['First line.', 'Second line! Still second.', 'New paragraph here'])
  assert.deepEqual(splitScript(text, 'paragraphs'), ['First line.\nSecond line! Still second.', 'New paragraph here'])
  assert.deepEqual(splitScript(text, 'sentences'), ['First line.', 'Second line!', 'Still second.', 'New paragraph here'])
  assert.deepEqual(splitScript('a b c d e', 'words', 2), ['a b', 'c d', 'e'])
})

test('fades and opacity per block', () => {
  const s = { opacity: 0.5, fadeIn: 1, fadeOut: 1 }
  assert.equal(textAlpha(s, 0, 90, FPS), 0)
  assert.equal(textAlpha(s, 15, 90, FPS), 0.25)
  assert.equal(textAlpha(s, 45, 90, FPS), 0.5)
  assert.equal(textAlpha(s, 75, 90, FPS), 0.25)
})

test('title cards: inserting moves what follows; removing and resizing move it back', () => {
  const p = project([script({ start: 2 }), script({ id: 'T2', start: 0, span: 1 })])
  const a: Arrangement = structuredClone(p.arrangement)
  a.layers = [{ id: 'L1', name: 'l', target: 'frame', start: 3, duration: 1, x: 0, y: 0, w: 0.1, h: 0.1 } as Layer]
  const d0 = a.duration
  const card = insertCard(a, 0, 2.01, '#112233', FPS)
  assert.equal(card.duration, 2)
  assert.equal(a.scenes[0].id, card.id)
  assert.equal(a.scenes[1].start, 2)
  assert.equal(a.duration, d0 + 2)
  assert.equal(a.texts![0].start, 4)
  assert.equal(a.texts![1].start, 2)
  assert.equal(a.layers![0].start, 5)
  setCardDuration(a, card.id, 3, FPS)
  assert.equal(a.scenes[1].start, 3)
  assert.equal(a.texts![0].start, 5)
  assert.equal(a.duration, d0 + 3)
  removeCard(a, card.id)
  assert.equal(a.duration, d0)
  assert.equal(a.texts![0].start, 2)
  assert.equal(a.layers![0].start, 3)
  assert.equal(a.scenes.length, p.arrangement.scenes.length)
})

test('a card text belongs to its card; regenerating keeps cards and texts in place', () => {
  const p = project()
  const a: Arrangement = structuredClone(p.arrangement)
  const card = insertCard(a, a.scenes.length, 2, '#000000', FPS)
  a.texts = [script({ id: 'TC', kind: 'title', scene: card.id, blocks: [{ id: 'b1', text: 'The end' }], perBlock: 2, gap: 0 })]
  const proj = { ...p, arrangement: a }
  const placed = placeTexts(proj)
  assert.equal(placed.length, 1)
  const end = Math.round(a.duration * FPS)
  assert.deepEqual(placed[0].cues, [{ block: 0, f0: end - 60, f1: end }])
  assert.equal(placed[0].clip, null)
  const again = generateArrangement({ ...proj, seed: 77 })
  assert.equal(again.scenes.at(-1)!.id, card.id)
  assert.equal(again.scenes.at(-1)!.start, again.duration - 2)
  assert.deepEqual(again.texts, a.texts)
})

test('editing clips still sets a single scene’s length when cards are there', () => {
  const p = project()
  const a: Arrangement = structuredClone(p.arrangement)
  insertCard(a, 0, 2, '#000000', FPS)
  const main = a.scenes[1]
  const before = main.duration
  main.panels[0].clips.push({ id: 'extra', sourceId: 'm0', start: 0, duration: 10, hold: 0, filter: 'none' })
  settleEdits(a, FPS)
  assert.ok(a.scenes[1].duration > before)
  assert.equal(a.scenes[0].duration, 2)
  assert.equal(a.duration, 2 + a.scenes[1].duration)
})

test('title-safe check', () => {
  assert.equal(outsideTitleSafe({ target: 'frame', x: 0.1, y: 0.35, w: 0.8, h: 0.3 }), false)
  assert.equal(outsideTitleSafe({ target: 'frame', x: 0.02, y: 0.35, w: 0.8, h: 0.3 }), true)
  assert.equal(outsideTitleSafe({ target: 'panel', x: 0, y: 0, w: 1, h: 1 }), false)
})
