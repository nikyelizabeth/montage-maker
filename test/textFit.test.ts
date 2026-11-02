import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, Scene, TextScript } from '../src/shared/montage/model'
import { bakeFit, DEFAULT_STYLE, dropHiddenBlocks, insertCard, placeTexts, scriptCues, scriptReport, splitScript } from '../src/shared/montage/text'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const FPS = 30

function montage(n: number, len: number): Arrangement {
  const scenes: Scene[] = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, start: i * len, duration: len, layout: { kind: 'custom', rects: [] }, panels: [] }))
  return { scenes, duration: n * len, mediaDuration: n * len, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: false }
}

const script = (texts: string[], over: Partial<TextScript> = {}): TextScript => ({
  id: 'T1',
  name: 's',
  kind: 'script',
  target: 'frame',
  start: 0,
  x: 0.1,
  y: 0.7,
  w: 0.8,
  h: 0.2,
  blocks: texts.map((text, i) => ({ id: `b${i + 1}`, text })),
  perBlock: 1,
  gap: 0,
  style: DEFAULT_STYLE,
  ...over
})

const spans = (s: TextScript, a: Arrangement): [number, number, number][] => scriptCues(s, a, FPS).map((c) => [c.block, c.f0, c.f1])

test('split by length: whole words, paragraph breaks kept, Unicode intact', () => {
  assert.deepEqual(splitScript('The quick brown fox jumps over the lazy dog.\n\nSecond paragraph here.', 'length', 15), [
    'The quick brown',
    'fox jumps over',
    'the lazy dog.',
    'Second',
    'paragraph here.'
  ])
  // A word longer than the limit is never cut.
  assert.deepEqual(splitScript('a supercalifragilistic b', 'length', 10), ['a', 'supercalifragilistic', 'b'])
  // Text without spaces breaks between words, losing nothing.
  const jp = '今日はいい天気ですね。明日も晴れるでしょう。'
  const parts = splitScript(jp, 'length', 6)
  assert.ok(parts.length > 1)
  assert.equal(parts.join(''), jp)
  // Counted by code point; emoji and accents are never split.
  assert.deepEqual(splitScript('café 👍🏽 ok', 'length', 9), ['café 👍🏽', 'ok'])
})

test('fit to a range: by text length, equally, with gaps; own block lengths kept', () => {
  const a = montage(5, 4)
  assert.deepEqual(spans(script(['a', 'bbb', 'cccccc'], { fit: { mode: 'range', from: 2, to: 12 } }), a), [
    [0, 60, 90],
    [1, 90, 180],
    [2, 180, 360]
  ])
  assert.deepEqual(spans(script(['a', 'bb', 'ccc'], { gap: 0.5, fit: { mode: 'range', from: 2, to: 12, weight: 'equal' } }), a), [
    [0, 60, 150],
    [1, 165, 255],
    [2, 270, 360]
  ])
  const manual = script(['a', 'bbb', 'cccc'], { fit: { mode: 'range', from: 2, to: 12 } })
  manual.blocks[1].duration = 2
  assert.deepEqual(spans(manual, a), [
    [0, 60, 108],
    [1, 108, 168],
    [2, 168, 360]
  ])
})

test('a fit follows the montage: a longer montage refits, the stored text is untouched', () => {
  const s = script(['one', 'two'], { fit: { mode: 'range' } })
  assert.equal(scriptCues(s, montage(5, 4), FPS).at(-1)!.f1, 600)
  assert.equal(scriptCues(s, montage(10, 4), FPS).at(-1)!.f1, 1200)
  assert.equal(s.blocks[0].duration, undefined)
  // The export and the preview place the fitted timing too.
  assert.equal(placeTexts({ render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720' }, arrangement: { ...montage(5, 4), texts: [s] } })[0].cues.at(-1)!.f1, 600)
})

test('fit by scene: one block per original scene, or several sharing a scene; title cards skipped', () => {
  const a = montage(5, 4)
  insertCard(a, 1, 3, '#000000', FPS)
  assert.deepEqual(spans(script(['a', 'b', 'c'], { fit: { mode: 'scenes' } }), a), [
    [0, 0, 120],
    [1, 210, 330],
    [2, 330, 450]
  ])
  assert.deepEqual(spans(script(['a', 'b', 'c', 'd'], { fit: { mode: 'scenes', weight: 'equal' } }), montage(2, 4)), [
    [0, 0, 60],
    [1, 60, 120],
    [2, 120, 180],
    [3, 180, 240]
  ])
})

test('too short and never shown are reported, not dropped; keep timing and truncate are explicit', () => {
  const a = montage(5, 4)
  const long = 'one two three four five six seven eight nine ten'
  const s = script(['hi', long, 'last'], { span: 2 })
  assert.deepEqual(scriptReport(s, a, FPS), { hidden: [2], short: [1] })
  assert.equal(s.blocks.length, 3)
  assert.deepEqual(dropHiddenBlocks(s, a, FPS).blocks.map((b) => b.text), ['hi', long])
  // With a reading speed (and no span) every block is long enough and shows.
  assert.deepEqual(scriptReport({ ...s, span: undefined, reading: 200 }, a, FPS), { hidden: [], short: [] })

  const fitted = script(['a', 'bbb', 'cccccc'], { fit: { mode: 'range', from: 2, to: 12 } })
  const kept = bakeFit(fitted, a, FPS)
  assert.equal(kept.fit, undefined)
  assert.deepEqual(spans(kept, a), spans(fitted, a))
  // Kept timing no longer follows the montage.
  assert.deepEqual(spans(kept, montage(10, 4)), spans(fitted, a))
})

test('keeping fitted timing of blocks shorter than a frame keeps their timing (regression)', () => {
  const a = montage(2, 4)
  const fitted = script(Array.from({ length: 1000 }, (_, i) => `line ${i}`), { fit: { mode: 'range', from: 1, to: 3 } })
  const kept = bakeFit(fitted, a, FPS)
  assert.ok(kept.blocks.every((b) => b.duration! > 0))
  assert.deepEqual(spans(kept, a), spans(fitted, a))
  assert.deepEqual(scriptReport(kept, a, FPS), scriptReport(fitted, a, FPS))
})

test('compatibility: scripts without a fit time as before', () => {
  const a = montage(5, 4)
  assert.deepEqual(spans(script(['a', 'b']), a), [
    [0, 0, 30],
    [1, 30, 60]
  ])
})
