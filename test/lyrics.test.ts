import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enablePatches, produce } from 'immer'
import {
  LYRIC_ANALYSIS_ASSIST,
  LYRICS_FEATURE,
  LYRIC_WORDS_FEATURE,
  applyLyricOp,
  cleanLyricEvents,
  cleanLyricWords,
  eventsFromLrc,
  lyricTime,
  lyricsText,
  parseLrc,
  projectUsesLyricWords,
  syllableWeight,
  undoLyricApply,
  type LyricEvent,
} from '../src/shared/montage/lyrics'
import { generateArrangement } from '../src/shared/montage/generate'
import { deriveRequires, KNOWN_FEATURES, newerFileReason, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const item = (i: number): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}`,
  name: `${i}`,
  kind: 'image',
  naturalDuration: null,
  width: 1000,
  height: 800,
  durationOverride: 2,
  filter: 'inherit',
  panels: [],
  assetId: `a${i}`
})
function project(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 }
  }
  const r = {
    media: [item(0), item(1), item(2), item(3)],
    audio: [],
    render,
    panels: normalizePanels([], render.layout),
    seed: 3
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}
const batch = (op: string, args: Record<string, unknown>): Batch => ({
  v: 1,
  label: 'ly',
  ops: [{ id: 'o0', op, args }]
})
const run = (p: Project, op: string, args: Record<string, unknown>): Project => {
  const b = batch(op, args)
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

test('add / set / remove each leave one undo snapshot', () => {
  const a0 = applyLyricOp([], { type: 'add', t: 2.5, text: '  Hello\nworld  ' })
  assert.equal(a0.ok, true)
  if (!a0.ok) return
  assert.deepEqual(a0.next, [{ id: 'ly1', t: 2.5, text: 'Hello world', source: 'manual' }])
  assert.deepEqual(undoLyricApply(a0), [])

  const a1 = applyLyricOp(a0.next, { type: 'add', t: 1, text: 'Intro', end: 2 })
  assert.equal(a1.ok, true)
  if (!a1.ok) return
  assert.equal(a1.next.length, 2)
  assert.equal(a1.next.find((e) => e.id === 'ly2')?.end, 2)
  assert.deepEqual(undoLyricApply(a1), a0.next)

  const a2 = applyLyricOp(a1.next, { type: 'set', id: 'ly1', t: 4, end: 6, text: 'Part' })
  assert.equal(a2.ok, true)
  if (!a2.ok) return
  assert.deepEqual(a2.next.find((e) => e.id === 'ly1'), {
    id: 'ly1',
    t: 4,
    end: 6,
    text: 'Part',
    source: 'manual',
  })

  // Moving a range keeps its length.
  const a3 = applyLyricOp(a2.next, { type: 'set', id: 'ly1', t: 5 })
  assert.equal(a3.ok, true)
  if (!a3.ok) return
  const moved = a3.next.find((e) => e.id === 'ly1')!
  assert.deepEqual([moved.t, moved.end], [5, 7])

  const a4 = applyLyricOp(a3.next, { type: 'set', id: 'ly1', end: null })
  assert.equal(a4.ok, true)
  if (!a4.ok) return
  assert.equal(a4.next.find((e) => e.id === 'ly1')!.end, undefined)

  const a5 = applyLyricOp(a4.next, { type: 'remove', id: 'ly1' })
  assert.equal(a5.ok, true)
  if (!a5.ok) return
  assert.equal(a5.next.length, 1)
  assert.deepEqual(undoLyricApply(a5), a4.next)
  const a6 = applyLyricOp(a5.next, { type: 'remove', id: 'ly2' })
  assert.equal(a6.ok, true)
  if (!a6.ok) return
  assert.deepEqual(a6.next, [])
})

test('ops refuse bad input; analysis source blocked while assist unfinished', () => {
  const base = applyLyricOp([], { type: 'add', t: 3, text: 'Line' })
  assert.equal(base.ok, true)
  if (!base.ok) return
  assert.equal(LYRIC_ANALYSIS_ASSIST.available, false)
  assert.match(LYRIC_ANALYSIS_ASSIST.label, /unfinished/i)

  for (const [op, reason] of [
    [{ type: 'add', t: 3, end: 2, text: 'x' }, 'end must be after start'],
    [{ type: 'add', t: -1, text: 'x' }, 'non-negative'],
    [{ type: 'add', t: 1, text: '   ' }, 'required'],
    [{ type: 'add', t: 1, text: 'x', source: 'analysis' }, 'unfinished'],
    [{ type: 'set', id: 'nope', t: 1 }, 'not found'],
    [{ type: 'set', id: 'ly1', end: 1 }, 'end must be after start'],
    [{ type: 'set', id: 'ly1', source: 'analysis' }, 'unfinished'],
    [{ type: 'remove', id: 'nope' }, 'not found'],
  ] as const) {
    const r = applyLyricOp(base.next, op as Parameters<typeof applyLyricOp>[1])
    assert.equal(r.ok, false, JSON.stringify(op))
    if (r.ok) continue
    assert.match(r.reason, new RegExp(reason, 'i'), r.reason)
  }
})

test('cleanLyricEvents drops bad rows; list export and times', () => {
  const cleaned = cleanLyricEvents([
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'a', t: 2, text: 'dup' },
    { t: 3, text: 'noid' },
    { id: 'b', t: -1, text: 'neg' },
    { id: 'c', t: 4, end: 3, text: 'x\u0000y', source: 'import' },
    { id: 'd', t: 5, text: '', source: 'manual' },
    7,
  ])
  assert.deepEqual(cleaned, [
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'c', t: 4, text: 'x y', source: 'import' },
  ])
  assert.equal(cleanLyricEvents([]), undefined)

  const list: LyricEvent[] = [
    { id: 'b', t: 75.5, text: 'Late', source: 'manual' },
    { id: 'a', t: 1.25, end: 2, text: 'One', source: 'import' },
  ]
  assert.equal(lyricTime(1.25), '0:01.250')
  assert.equal(lyricTime(75.5), '1:15.500')
  assert.equal(lyricsText(list), '0:01.250 -> 0:02.000  One\r\n1:15.500  Late\r\n')
})

test('parseLrc + importReplace / importAppend with undo', () => {
  const sample = `[ti:Demo]
[ar:Test]
[00:12.00]First line
[00:15.50][00:20.00]Chorus
[bad]skip
[01:00.123]End phrase
`
  const { events, skipped } = parseLrc(sample)
  assert.ok(skipped >= 2)
  assert.equal(events[0]?.text, 'First line')
  assert.equal(events[0]?.t, 12)
  assert.equal(events[0]?.end, 15.5)
  assert.equal(events[1]?.t, 15.5)
  assert.equal(events[2]?.t, 20)
  assert.equal(events[2]?.text, 'Chorus')
  assert.equal(events[3]?.t, 60.123)
  assert.equal(events.every((e) => e.source === 'import'), true)

  const built = eventsFromLrc(sample)
  assert.equal(built.events[0]?.id, 'ly1')
  const replaced = applyLyricOp([{ id: 'old', t: 0, text: 'gone', source: 'manual' }], {
    type: 'importReplace',
    events: built.events,
  })
  assert.equal(replaced.ok, true)
  if (!replaced.ok) return
  assert.equal(replaced.next[0]?.source, 'import')
  assert.equal(undoLyricApply(replaced)[0]?.text, 'gone')

  const appended = applyLyricOp(replaced.next.slice(0, 1), {
    type: 'importAppend',
    events: built.events.slice(0, 1),
  })
  assert.equal(appended.ok, true)
  if (!appended.ok) return
  assert.equal(appended.next.length, 2)
  // Duplicate id from import is remapped.
  assert.notEqual(appended.next[0]!.id, appended.next[1]!.id)
})

test('arrangement.lyrics persist: normalize, requires stamp, regenerate keeps, lyric.* ops', () => {
  assert.ok(KNOWN_FEATURES.includes(LYRICS_FEATURE))
  const p0 = project()
  assert.equal(p0.arrangement.lyrics, undefined)
  assert.equal(deriveRequires(p0).includes(LYRICS_FEATURE), false)

  const p1 = run(p0, 'lyric.add', { t: 2.5, text: '  Hello\nworld  ' })
  assert.deepEqual(p1.arrangement.lyrics, [{ id: 'ly1', t: 2.5, text: 'Hello world', source: 'manual' }])
  assert.ok(deriveRequires(p1).includes(LYRICS_FEATURE))
  assert.deepEqual(withRequires(p1).requires, [LYRICS_FEATURE])

  const raw = JSON.parse(JSON.stringify(p1)) as Project
  raw.arrangement.lyrics = [
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'a', t: 2, text: 'dup' },
    { id: 'b', t: -1, text: 'neg' },
    { id: 'c', t: 4, end: 3, text: 'x\u0000y', source: 'import' },
    7
  ] as never
  const cleaned = normalizeProject(raw).arrangement.lyrics!
  assert.deepEqual(cleaned, [
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'c', t: 4, text: 'x y', source: 'import' }
  ])

  const kept = run(p0, 'lyric.add', { t: 1, text: 'Keep' })
  const again = generateArrangement({
    media: kept.media,
    audio: [],
    render: kept.render,
    panels: kept.panels,
    seed: 9,
    arrangement: kept.arrangement
  })
  assert.equal(again.lyrics![0].text, 'Keep')

  const p2 = run(p1, 'lyric.set', { id: 'ly1', t: 4, end: 6, text: 'Part' })
  assert.deepEqual(p2.arrangement.lyrics![0], {
    id: 'ly1',
    t: 4,
    end: 6,
    text: 'Part',
    source: 'manual'
  })
  const p3 = run(p2, 'lyric.remove', { id: 'ly1' })
  assert.equal(p3.arrangement.lyrics, undefined)
  assert.equal(planBatch(p1, batch('lyric.set', { id: 'nope', t: 1 }), 'user', ctx).ok, false)
})

test('CM-5: cleanLyricWords + requires lyric-words stamp', () => {
  assert.ok(KNOWN_FEATURES.includes(LYRIC_WORDS_FEATURE))
  const words = cleanLyricWords(
    [
      { t: 1.5, end: 2, text: 'two' },
      { t: 1, text: 'one' },
      { t: 0.5, text: 'before-line' },
      { t: 4, text: 'at-end' },
      { t: 2.5, text: '' },
      { t: 2.2, end: 9, text: 'clamp' },
      7,
    ],
    { t: 1, end: 4 },
  )
  assert.deepEqual(words, [
    { t: 1, text: 'one' },
    { t: 1.5, end: 2, text: 'two' },
    { t: 2.2, end: 4, text: 'clamp' },
  ])
  assert.equal(cleanLyricWords([], { t: 0, end: 1 }), undefined)

  const lineOnly: LyricEvent[] = [{ id: 'ly1', t: 1, end: 3, text: 'Hello world', source: 'manual' }]
  assert.equal(projectUsesLyricWords(lineOnly), false)
  const p0 = project()
  p0.arrangement.lyrics = lineOnly
  assert.deepEqual(deriveRequires(p0).filter((f) => f === LYRICS_FEATURE || f === LYRIC_WORDS_FEATURE), [
    LYRICS_FEATURE,
  ])

  const withWords: LyricEvent[] = [
    {
      id: 'ly1',
      t: 1,
      end: 3,
      text: 'Hello world',
      source: 'manual',
      words: [
        { t: 1, end: 2, text: 'Hello' },
        { t: 2, end: 3, text: 'world' },
      ],
    },
  ]
  assert.equal(projectUsesLyricWords(withWords), true)
  p0.arrangement.lyrics = withWords
  assert.deepEqual(withRequires(p0).requires?.filter((f) => f === LYRICS_FEATURE || f === LYRIC_WORDS_FEATURE), [
    LYRICS_FEATURE,
    LYRIC_WORDS_FEATURE,
  ])
  assert.equal(newerFileReason({ version: 4, requires: [LYRICS_FEATURE, LYRIC_WORDS_FEATURE] }), null)
})

test('CM-5: splitWords even vs syllable, snap, undo; set shifts/clears words', () => {
  assert.ok(syllableWeight('beautiful') > syllableWeight('hi'))
  const base = applyLyricOp([], {
    type: 'add',
    t: 10,
    end: 14,
    text: 'Hi beautiful',
  })
  assert.equal(base.ok, true)
  if (!base.ok) return

  const noEnd = applyLyricOp(
    [{ id: 'ly1', t: 1, text: 'No end', source: 'manual' }],
    { type: 'splitWords', id: 'ly1', mode: 'even' },
  )
  assert.equal(noEnd.ok, false)
  if (!noEnd.ok) assert.match(noEnd.reason, /end/i)

  const even = applyLyricOp(base.next, { type: 'splitWords', id: 'ly1', mode: 'even' })
  assert.equal(even.ok, true)
  if (!even.ok) return
  assert.deepEqual(
    even.next[0]!.words!.map((w) => [w.t, w.end, w.text]),
    [
      [10, 12, 'Hi'],
      [12, 14, 'beautiful'],
    ],
  )
  assert.deepEqual(undoLyricApply(even), base.next)

  const syl = applyLyricOp(base.next, { type: 'splitWords', id: 'ly1', mode: 'syllable' })
  assert.equal(syl.ok, true)
  if (!syl.ok) return
  const w0 = syl.next[0]!.words![0]!
  const w1 = syl.next[0]!.words![1]!
  assert.equal(w0.text, 'Hi')
  assert.equal(w1.text, 'beautiful')
  // "beautiful" has more vowel groups than "Hi" → longer span
  assert.ok((w1.end! - w1.t) > (w0.end! - w0.t))

  const snapped = applyLyricOp(base.next, {
    type: 'splitWords',
    id: 'ly1',
    mode: 'even',
    snapBeats: [10.2, 11.9, 13.5, 20],
  })
  assert.equal(snapped.ok, true)
  if (!snapped.ok) return
  assert.equal(snapped.next[0]!.words![0]!.t, 10.2)
  assert.equal(snapped.next[0]!.words![1]!.t, 11.9)
  // Non-decreasing after snap
  assert.ok(snapped.next[0]!.words![1]!.t >= snapped.next[0]!.words![0]!.t)

  const moved = applyLyricOp(even.next, { type: 'set', id: 'ly1', t: 20 })
  assert.equal(moved.ok, true)
  if (!moved.ok) return
  assert.deepEqual(
    moved.next[0]!.words!.map((w) => [w.t, w.end, w.text]),
    [
      [20, 22, 'Hi'],
      [22, 24, 'beautiful'],
    ],
  )

  const shorter = applyLyricOp(even.next, { type: 'set', id: 'ly1', end: 11 })
  assert.equal(shorter.ok, true)
  if (!shorter.ok) return
  assert.deepEqual(
    shorter.next[0]!.words!.map((w) => w.text),
    ['Hi'],
  )

  const textClears = applyLyricOp(even.next, { type: 'set', id: 'ly1', text: 'New line' })
  assert.equal(textClears.ok, true)
  if (!textClears.ok) return
  assert.equal(textClears.next[0]!.words, undefined)

  const cleared = applyLyricOp(even.next, { type: 'clearWords', id: 'ly1' })
  assert.equal(cleared.ok, true)
  if (!cleared.ok) return
  assert.equal(cleared.next[0]!.words, undefined)
  assert.equal(cleared.label, 'Clear lyric words')
  assert.deepEqual(undoLyricApply(cleared), even.next)

  const cleaned = cleanLyricEvents([
    {
      id: 'a',
      t: 1,
      end: 3,
      text: 'ok',
      source: 'manual',
      words: [
        { t: 1, end: 2, text: 'ok' },
        { t: 9, text: 'out' },
      ],
    },
  ])
  assert.deepEqual(cleaned![0]!.words, [{ t: 1, end: 2, text: 'ok' }])

  const p0 = project()
  const p1 = run(p0, 'lyric.add', { t: 10, end: 14, text: 'Hi beautiful' })
  const p2 = run(p1, 'lyric.splitWords', { id: 'ly1', mode: 'even' })
  assert.equal(p2.arrangement.lyrics![0]!.words!.length, 2)
  assert.ok(deriveRequires(p2).includes(LYRIC_WORDS_FEATURE))
  const p3 = run(p2, 'lyric.clearWords', { id: 'ly1' })
  assert.equal(p3.arrangement.lyrics![0]!.words, undefined)
  assert.equal(deriveRequires(p3).includes(LYRIC_WORDS_FEATURE), false)

  const kept = generateArrangement({
    media: p2.media,
    audio: [],
    render: p2.render,
    panels: p2.panels,
    seed: 2,
    arrangement: p2.arrangement,
  })
  assert.equal(kept.lyrics![0]!.words!.length, 2)

  const lrc = parseLrc('[00:01.00]Line one\n')
  assert.equal(lrc.events[0]!.words, undefined)
})
