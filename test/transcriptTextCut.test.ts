import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { cutSourceRanges, findCandidates, mergeRanges, montageToSource, sourceToMontage, transcriptWords, wordAt } from '../src/shared/montage/textCut'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, msg?: string): void => assert.ok(Math.abs(x - y) < 1e-6, `${msg ?? ''} ${x} ≠ ${y}`)

const item: MediaItem = { id: 'v1', path: 'C:/lib/talk.mp4', name: 'talk', kind: 'video', naturalDuration: 10, durationOverride: null, width: 1920, height: 1080, filter: 'inherit', panels: [] }

function arrangement(): Arrangement {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1920x1080' as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['1x1'], minPanels: 1, maxPanels: 1, sceneLength: 10 } }
  return structuredClone(generateArrangement({ media: [item], audio: [], render, panels: normalizePanels([], render.layout), seed: 7 }))
}

const segments = [
  { start: 0, end: 2, text: 'Hello everyone welcome' },
  { start: 2, end: 3, text: 'um so' },
  { start: 4.5, end: 6, text: 'today we talk' }
]

test('words are spread evenly over their segment and found by time', () => {
  const w = transcriptWords(segments)
  assert.equal(w.length, 8)
  near(w[0].end, 2 / 3)
  assert.equal(wordAt(w, 0.1), 0)
  assert.equal(wordAt(w, 3.8), -1)
  assert.equal(w[wordAt(w, 5.9)].text, 'talk')
})

test('filler words and long pauses are candidates, nothing else', () => {
  const w = transcriptWords(segments)
  const c = findCandidates(w, segments)
  assert.deepEqual(c.map((x) => x.kind), ['filler', 'silence'])
  assert.equal(c[0].label, 'um')
  near(c[1].start, 3)
  near(c[1].end, 4.5)
})

test('mergeRanges joins overlaps', () => {
  assert.deepEqual(mergeRanges([{ start: 3, end: 4 }, { start: 1, end: 2 }, { start: 1.5, end: 3 }]), [{ start: 1, end: 4 }])
})

test('cutSourceRanges splits, removes and closes the gap; undo is the caller (clone) and the source stays', () => {
  const a = arrangement()
  const before = structuredClone(a)
  const total = a.duration
  const r = cutSourceRanges(a, 'v1', [{ start: 3, end: 4.5 }], FPS, item)
  assert.equal(r.removed, 1)
  near(r.closed, 1.5)
  near(a.duration, total - 1.5)
  const clips = a.scenes[0].panels[0].clips
  assert.equal(clips.length, 2)
  near(clips[0].duration, 3)
  near(clips[1].start, 3)
  near(clips[1].in ?? 0, 4.5)
  assert.equal(item.naturalDuration, 10)
  // The pre-edit snapshot is untouched (what undo restores).
  assert.equal(before.scenes[0].panels[0].clips.length, 1)
})

test('seek maps both ways and follows a cut', () => {
  const a = arrangement()
  const base = a.scenes[0].start - a.scenes[0].panels[0].offset
  near(sourceToMontage(a, 'v1', 5) ?? -1, base + 5)
  near(montageToSource(a, 'v1', base + 5) ?? -1, 5)
  cutSourceRanges(a, 'v1', [{ start: 3, end: 4.5 }], FPS, item)
  near(sourceToMontage(a, 'v1', 5) ?? -1, base + 3.5)
  near(montageToSource(a, 'v1', base + 3.5) ?? -1, 5)
  assert.equal(sourceToMontage(a, 'v1', 3.5), null)
  assert.equal(sourceToMontage(a, 'nope', 1), null)
})

test('word list keys are handled locally (and stopped); modified keys go to the global shortcuts', async () => {
  const { transcriptKeyAction } = await import('../src/renderer/src/components/TranscriptPanel')
  const k = (key: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({ key, ctrlKey: false, altKey: false, metaKey: false, ...mods })
  assert.equal(transcriptKeyAction(k('ArrowLeft'), false), 'prev')
  assert.equal(transcriptKeyAction(k('ArrowRight'), true), 'next')
  assert.equal(transcriptKeyAction(k('Delete'), true), 'cut')
  assert.equal(transcriptKeyAction(k('Backspace'), true), 'cut')
  assert.equal(transcriptKeyAction(k('Delete'), false), null)
  assert.equal(transcriptKeyAction(k('ArrowLeft', { ctrlKey: true }), false), null)
  assert.equal(transcriptKeyAction(k(' '), false), null)
})

test('Cut selected words is a local Delete command in the registry', async () => {
  const { commandById } = await import('../src/shared/commands')
  const c = commandById('text.cutTranscriptSelection')
  assert.ok(c)
  assert.equal(c.label, 'Cut selected words')
  assert.equal(c.shortcut, 'Delete')
  assert.equal(c.local, true)
})

test('cutSourceRanges refuses when no clip plays the source', () => {
  const a = arrangement()
  const r = cutSourceRanges(a, 'other', [{ start: 1, end: 2 }], FPS, item)
  assert.equal(r.removed, 0)
  assert.ok(r.reason)
})
