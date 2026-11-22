import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { captionCues, captionsStale, scriptToCues, staleCaptionIds, splitSegment, toSrt, toVtt } from '../src/shared/montage/captions'
import { parseSrt, scriptCues } from '../src/shared/montage/text'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()
const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const segs = [
  { start: 0.5, end: 2.0, text: ' Hello   there ' },
  { start: 2.0, end: 4.25, text: 'General Kenobi' },
  { start: 4.3, end: 4.31, text: 'blip' }
]

test('cues are cleaned, ordered, offset and never overlap', () => {
  const cues = captionCues([segs[1], segs[0], { start: 1.9, end: 3, text: 'late' }, segs[2]], 1)
  assert.deepEqual(cues[0], { start: 1.5, end: 2.9, text: 'Hello there' })
  assert.equal(cues.some((c) => c.text === 'blip'), false)
  for (let i = 0; i + 1 < cues.length; i++) assert.ok(cues[i].end <= cues[i + 1].start)
  assert.equal(captionCues([{ start: 0, end: 1, text: 'gone' }], -5).length, 0)
})

test('a long segment splits on words, timed by length, covering the whole segment', () => {
  const text = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ')
  const parts = splitSegment({ start: 10, end: 20, text })
  assert.ok(parts.length > 1)
  assert.ok(parts.every((p) => p.text.length <= 84))
  assert.equal(parts[0].start, 10)
  assert.equal(parts[parts.length - 1].end, 20)
  assert.equal(parts.map((p) => p.text).join(' '), text)
})

test('SRT and VTT output; SRT reads back through parseSrt with millisecond timing', () => {
  const cues = captionCues(segs)
  const srt = toSrt(cues)
  assert.ok(srt.startsWith('1\n00:00:00,500 --> 00:00:02,000\nHello there\n'))
  assert.ok(toVtt(cues).startsWith('WEBVTT\n\n00:00:00.500 --> 00:00:02.000\nHello there\n'))
  const back = parseSrt(srt)
  assert.equal(back.skipped, 0)
  assert.deepEqual(back.blocks, [{ text: 'Hello there', at: 0.5, duration: 1.5 }, { text: 'General Kenobi', at: 2, duration: 2.25 }])
})

test('text.addCaptions: one op, undo-safe, saved with the project, old projects unchanged', () => {
  const p = project()
  const before = JSON.stringify(p)
  const b: Batch = { v: 1, label: 'Captions', ops: [{ id: 'o1', op: 'text.addCaptions', args: { srt: toSrt(captionCues(segs)), offset: 1, asset: 'a1', source: '100|200|v1', lang: 'en', by: 'whisper.cpp' } }] }
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  assert.equal(JSON.stringify(p), before, 'dry run changes nothing')
  const [next, , inverse] = produceWithPatches(p, (d) => applyProjectBatch(d, b, ctx))
  assert.equal(applyPatches(next, inverse).arrangement.texts, p.arrangement.texts, 'undo restores the project')
  const t = next.arrangement.texts![0]
  assert.equal(t.captions?.asset, 'a1')
  assert.equal(t.blocks.length, 2)
  assert.equal(t.blocks[0].at, 1.5)
  const fps = 30
  const cues = scriptCues(t, next.arrangement, fps)
  assert.equal(cues[0].f0, 45)
  assert.equal(cues[0].f1, 90)
  assert.deepEqual(JSON.parse(JSON.stringify(next)).arrangement.texts[0], JSON.parse(JSON.stringify(t)))
  assert.equal(scriptToCues(t)[1].end, 5.25)
})

test('text.addCaptions refuses an unreadable transcript', () => {
  const plan = planBatch(project(), { v: 1, label: 'x', ops: [{ id: 'o1', op: 'text.addCaptions', args: { srt: 'nothing here', asset: 'a', source: 's', lang: 'en', by: 'w' } }] }, 'user', ctx)
  assert.equal(plan.ok, false)
})

test('stale analysis is detected from the recorded source, never silently rewritten', () => {
  const s = { captions: { asset: 'a1', source: '100|200|v1', lang: 'en', by: 'w' } }
  assert.equal(captionsStale(s, '100|200|v1'), false)
  assert.equal(captionsStale(s, '100|999|v1'), true)
  assert.equal(captionsStale(s, null), false)
  assert.equal(captionsStale({}, '1|1|1'), false)
})

test('staleCaptionIds flips after re-analysis; old texts and unknown assets are unchanged', () => {
  const scripts = [
    { id: 't1', captions: { asset: 'a1', source: 'v1', lang: 'en', by: 'w' } },
    { id: 't2' },
    { id: 't3', captions: { asset: 'gone', source: 'v1', lang: 'en', by: 'w' } }
  ]
  assert.deepEqual(staleCaptionIds(scripts, { a1: 'v1' }), [])
  assert.deepEqual(staleCaptionIds(scripts, { a1: 'v2' }), ['t1'])
  assert.deepEqual(staleCaptionIds(scripts, {}), [])
})
