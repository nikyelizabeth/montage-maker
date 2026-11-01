import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, Scene, TextScript } from '../src/shared/montage/model'
import { DEFAULT_STYLE, overrideOccurrence, scriptCues } from '../src/shared/montage/text'
import { applyTrackEdit, duplicateText, edgeAt, splitText, expandable, itemAt, moveItem, moveText, trackRows, trimItem, trimText, visibleItems } from '../src/shared/montage/textTrack'

const FPS = 30

function montage(n: number, len: number, texts: TextScript[] = []): Arrangement {
  const scenes: Scene[] = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, start: i * len, duration: len, layout: { kind: 'custom', rects: [] }, panels: [] }))
  return { scenes, duration: n * len, mediaDuration: n * len, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: false, texts }
}

const text = (id: string, over: Partial<TextScript> = {}): TextScript => ({
  id,
  name: id,
  kind: 'title',
  target: 'frame',
  start: 0,
  x: 0,
  y: 0,
  w: 1,
  h: 0.2,
  blocks: [{ id: 'b1', text: 'Hello' }],
  perBlock: 2,
  gap: 0,
  style: DEFAULT_STYLE,
  ...over
})

const script = (id: string, n: number, over: Partial<TextScript> = {}): TextScript =>
  text(id, { kind: 'script', blocks: Array.from({ length: n }, (_, i) => ({ id: `b${i + 1}`, text: `block ${i + 1}` })), perBlock: 1, ...over })

test('rows: texts top first, a bar over each text, expanded rows only for repeating texts and scripts', () => {
  const title = text('T1', { start: 2, span: 4, perBlock: 4 })
  const rep = text('T2', { schedule: { mode: 'scenes', every: 5, duration: 3 } })
  const sc = script('T3', 3, { start: 1 })
  const a = montage(20, 4, [title, rep, sc])
  const rows = trackRows(a, FPS, new Set(['T1', 'T2', 'T3']))
  assert.deepEqual(
    rows.map((r) => [r.text, r.sub]),
    [
      ['T3', false],
      ['T3', true],
      ['T2', false],
      ['T2', true],
      ['T1', false]
    ]
  )
  assert.equal(expandable(title), false)
  assert.deepEqual(rows[4].span, { f0: 60, f1: 180 })
  // A script's blocks; a repeating text's appearances with their ids.
  assert.deepEqual(rows[0].items, [
    { f0: 30, f1: 60, block: 0 },
    { f0: 60, f1: 90, block: 1 },
    { f0: 90, f1: 120, block: 2 }
  ])
  assert.deepEqual(
    rows[2].items.map((i) => [i.occ, i.f0, i.f1]),
    [
      ['s0', 0, 90],
      ['s5', 600, 690],
      ['s10', 1200, 1290],
      ['s15', 1800, 1890]
    ]
  )
  assert.deepEqual(rows[2].span, { f0: 0, f1: 1890 })
  // Collapsed: no expanded row.
  assert.equal(trackRows(a, FPS, new Set()).length, 3)
})

test('rows mark skipped and changed appearances; a text that never shows has no bar', () => {
  let rep = text('T1', { schedule: { mode: 'seconds', every: 10, duration: 2 } })
  rep = overrideOccurrence(rep, 'n2', { skip: true })
  rep = overrideOccurrence(rep, 'n3', { shift: 1 })
  const late = text('T2', { start: 100 })
  const rows = trackRows(montage(10, 4, [rep, late]), FPS, new Set())
  assert.equal(rows[0].span, null)
  assert.deepEqual(
    rows[1].items.map((i) => [i.occ, i.f0, !!i.skipped, !!i.changed]),
    [
      ['n1', 0, false, false],
      ['n2', 300, true, false],
      ['n3', 630, false, true],
      ['n4', 900, false, false]
    ]
  )
})

test('hit testing and the visible range use binary search, overlaps included', () => {
  const rep = text('T1', { schedule: { mode: 'seconds', every: 1, duration: 3, overlap: 'allow' } })
  const a = montage(250, 4, [rep])
  const [row] = trackRows(a, FPS, new Set())
  assert.equal(row.items.length, 1000)
  assert.equal(row.maxLen, 90)
  // Frame 3000 is inside the appearances starting at 2940, 2970 and 3000: the latest one wins.
  assert.equal(row.items[itemAt(row, 3000)].f0, 3000)
  assert.equal(row.items[itemAt(row, 3010)].f0, 3000)
  const [from, to] = visibleItems(row, 3000, 3060)
  assert.deepEqual([row.items[from].f0, row.items[to - 1].f0], [2910, 3030])
  assert.equal(itemAt(trackRows(montage(5, 4, [text('T2', { start: 2 })]), FPS, new Set())[0], 10), -1)
  // Edges: the closest within the tolerance.
  const sc = trackRows(montage(5, 4, [script('S', 3)]), FPS, new Set())[0]
  assert.deepEqual(edgeAt(sc, 31, 3), { index: 0, edge: 'end' })
  assert.deepEqual(edgeAt(sc, 2, 3), { index: 0, edge: 'start' })
  assert.equal(edgeAt(sc, 45, 3), null)
})

test('a 10,000-block script and a 20,000-appearance rule build quickly', () => {
  const big = script('S', 10000, { perBlock: 0.5 })
  const many = text('R', { schedule: { mode: 'seconds', every: 0.2, duration: 0.1 } })
  const a = montage(1500, 4, [big, many])
  const t = performance.now()
  const rows = trackRows(a, FPS, new Set(['S', 'R']))
  assert.ok(performance.now() - t < 500)
  assert.equal(rows[0].items.length, 20000)
  assert.equal(rows[2].items.length, 10000)
})

test('a panel text in every scene: its bar shows only where the panel exists; appearances stay whole', () => {
  const a = montage(3, 4, [text('P', { target: 'panel', panel: 1, schedule: { mode: 'whole' } })])
  const panel = { id: 'p1', index: 1, mirrorOf: null, flip: 'none' as const, offset: 0, length: 4, clips: [], itemCount: 0, passLength: 0 }
  a.scenes[0].panels = [panel]
  a.scenes[2].panels = [panel]
  const [row] = trackRows(a, FPS, new Set())
  assert.deepEqual(
    row.items.map((i) => [i.occ, i.f0, i.f1]),
    [['range', 0, 360]]
  )
  assert.deepEqual(
    row.shows.map((i) => [i.f0, i.f1]),
    [
      [0, 120],
      [240, 360]
    ]
  )
})

/** The bar and items of text `id` after an edit. */
function after(a: Arrangement, id: string, edit: ReturnType<typeof moveText>): { span: [number, number] | null; items: [string | number, number, number][] } {
  assert.ok(edit)
  const t = a.texts!.find((x) => x.id === id)!
  const b = { ...a, texts: a.texts!.map((x) => (x.id === id ? applyTrackEdit(t, edit) : x)) }
  const row = trackRows(b, FPS, new Set()).find((r) => r.text === id)!
  return { span: row.span ? [row.span.f0, row.span.f1] : null, items: row.items.map((i) => [i.occ ?? i.block!, i.f0, i.f1]) }
}

test('moving a whole text: a title its start, a fitted script its range, a repeat rule its range', () => {
  const title = text('T', { start: 2, span: 4, perBlock: 4 })
  const fitted = script('F', 2, { fit: { mode: 'range', from: 4, to: 8 } })
  const rep = text('R', { schedule: { mode: 'seconds', every: 10, duration: 2, from: 1 } })
  const a = montage(10, 4, [title, fitted, rep])
  assert.deepEqual(after(a, 'T', moveText(title, FPS, 1.01)).span, [90, 210])
  assert.deepEqual(after(a, 'T', moveText(title, FPS, -5)).span, [0, 120])
  assert.deepEqual(moveText(fitted, FPS, -1)!.patch, { fit: { mode: 'range', from: 3, to: 7 } })
  assert.deepEqual(after(a, 'F', moveText(fitted, FPS, -1)).span, [90, 210])
  assert.deepEqual(
    after(a, 'R', moveText(rep, FPS, 2)).items.map((i) => i[1]),
    [90, 390, 690, 990]
  )
  // Not before the start of the montage; locked or tied to a scene by its rule: no move.
  assert.deepEqual(moveText(rep, FPS, -5)!.patch.schedule, { mode: 'seconds', every: 10, duration: 2 })
  assert.equal(moveText({ ...title, locked: true }, FPS, 1), null)
  assert.equal(moveText(text('O', { schedule: { mode: 'once', atScene: 's3' } }), FPS, 1), null)
})

test('trimming a whole text', () => {
  const a0 = montage(10, 4)
  const title = text('T', { start: 2, span: 4, perBlock: 4 })
  const sc = script('S', 4, { start: 0 })
  const rep = text('R', { schedule: { mode: 'scenes', every: 2, duration: 2 } })
  const whole = text('W', { schedule: { mode: 'whole', from: 4, to: 20 } })
  const fitted = script('F', 2, { fit: { mode: 'range', from: 4, to: 8 } })
  const a = { ...a0, texts: [title, sc, rep, whole, fitted] }
  const span = (id: string) => trackRows(a, FPS, new Set()).find((r) => r.text === id)!.span!
  // A title: its end, and its start keeping the end.
  assert.deepEqual(after(a, 'T', trimText(title, span('T'), a, FPS, 'end', 2)).span, [60, 240])
  assert.deepEqual(after(a, 'T', trimText(title, span('T'), a, FPS, 'start', 1)).span, [90, 180])
  assert.deepEqual(after(a, 'T', trimText(title, span('T'), a, FPS, 'start', 10)).span, [179, 180])
  // A script: cut off at the end; its start edge isn't draggable.
  assert.deepEqual(after(a, 'S', trimText(sc, span('S'), a, FPS, 'end', -1.5)).items, [
    [0, 0, 30],
    [1, 30, 60],
    [2, 60, 75]
  ])
  assert.equal(trimText(sc, span('S'), a, FPS, 'start', 1), null)
  // Repeating every N scenes: each appearance's length; a range text: its range (to the end: open).
  assert.deepEqual(trimText(rep, span('R'), a, FPS, 'end', 1)!.patch.schedule, { mode: 'scenes', every: 2, duration: 3 })
  assert.equal(trimText(rep, span('R'), a, FPS, 'start', 1), null)
  assert.deepEqual(trimText(whole, span('W'), a, FPS, 'end', 100)!.patch.schedule, { mode: 'whole', from: 4 })
  assert.deepEqual(trimText(whole, span('W'), a, FPS, 'start', -10)!.patch.schedule, { mode: 'whole', to: 20 })
  assert.deepEqual(trimText(fitted, span('F'), a, FPS, 'end', 2)!.patch.fit, { mode: 'range', from: 4, to: 10 })
})

test('one appearance or one block changes alone; the rule and the other appearances stay', () => {
  const rep = text('R', { schedule: { mode: 'seconds', every: 10, duration: 2 } })
  const a = montage(10, 4, [rep])
  const items = trackRows(a, FPS, new Set())[0].items
  const moved = after(a, 'R', moveItem(rep, items[1], FPS, 1.5))
  assert.deepEqual(moved.items, [
    ['n1', 0, 60],
    ['n2', 345, 405],
    ['n3', 600, 660],
    ['n4', 900, 960]
  ])
  const longer = applyTrackEdit(rep, trimItem(rep, items[2], FPS, 'end', 1)!)
  assert.deepEqual(longer.schedule!.overrides, { n3: { duration: 3 } })
  assert.equal(longer.schedule!.duration, 2)
  const later = applyTrackEdit(rep, trimItem(rep, items[0], FPS, 'start', 0.5)!)
  assert.deepEqual(later.schedule!.overrides, { n1: { shift: 0.5, duration: 1.5 } })
  // Blocks: their own length; a subtitle block with its own time also moves.
  const sc = script('S', 3)
  const b = montage(3, 4, [sc])
  const bi = trackRows(b, FPS, new Set())[0].items
  assert.deepEqual(trimItem(sc, bi[1], FPS, 'end', 0.5), { patch: {}, block: { index: 1, duration: 1.5 } })
  assert.deepEqual(after(b, 'S', trimItem(sc, bi[1], FPS, 'end', 0.5)).items, [
    [0, 0, 30],
    [1, 30, 75],
    [2, 75, 105]
  ])
  assert.equal(moveItem(sc, bi[1], FPS, 1), null)
  const srt = script('Q', 2, { blocks: [{ id: 'a', text: 'x', at: 1, duration: 1 }, { id: 'b', text: 'y', at: 3, duration: 1 }] })
  const qi = trackRows(montage(3, 4, [srt]), FPS, new Set())[0].items
  assert.deepEqual(moveItem(srt, qi[1], FPS, 0.5)!.block, { index: 1, at: 3.5 })
  assert.deepEqual(trimItem(srt, qi[0], FPS, 'start', 0.5)!.block, { index: 0, at: 1.5, duration: 0.5 })
  assert.equal(trimItem({ ...srt, locked: true }, qi[0], FPS, 'end', 1), null)
})

/** Every shown frame as [frame, text of the block], so a split can be compared with the original. */
function frames(a: Arrangement, texts: TextScript[]): string[] {
  const out: string[] = []
  for (const t of texts) for (const c of scriptCues(t, a, FPS)) for (let f = c.f0; f < c.f1; f++) out.push(`${f}:${t.blocks[c.block].text}`)
  return out.sort()
}

test('splitting at the playhead keeps every frame as it was', () => {
  const a = montage(10, 4)
  const cases: [string, TextScript, number][] = [
    ['title, inside', text('T', { start: 2, span: 4, perBlock: 4 }), 100],
    ['script, inside a block', script('S', 4, { start: 1, gap: 0.5 }), 80],
    ['script, in a gap', script('S', 4, { start: 1, gap: 0.5 }), 72],
    ['subtitles', script('Q', 3, { blocks: [{ id: 'a', text: 'x', at: 1, duration: 1 }, { id: 'b', text: 'y', at: 3, duration: 2 }, { id: 'c', text: 'z', at: 6, duration: 1 }] }), 120],
    ['fitted', script('F', 5, { fit: { mode: 'range', from: 4, to: 14 } }), 250],
    ['in a title card scene', text('C', { scene: 's2', start: 1, perBlock: 2 }), 300]
  ]
  for (const [name, t, F] of cases) {
    const parts = splitText(t, a, FPS, F, 'NEW')
    assert.ok(parts, name)
    assert.deepEqual(frames(a, parts), frames(a, [t]), name)
    assert.equal(parts[1].id, 'NEW')
    // Nothing of the first after F, nothing of the second before it.
    assert.ok(scriptCues(parts[0], a, FPS).every((c) => c.f1 <= F), name)
    assert.ok(scriptCues(parts[1], a, FPS).every((c) => c.f0 >= F), name)
  }
})

test('split is refused for repeating, looping or locked texts and outside the text', () => {
  const a = montage(10, 4)
  assert.equal(splitText(text('R', { schedule: { mode: 'seconds', every: 5 } }), a, FPS, 30, 'N'), null)
  assert.equal(splitText(script('L', 2, { loop: true }), a, FPS, 30, 'N'), null)
  assert.equal(splitText(text('K', { locked: true, perBlock: 4 }), a, FPS, 30, 'N'), null)
  assert.equal(splitText(text('T', { start: 2 }), a, FPS, 30, 'N'), null)
  assert.equal(splitText(text('T', { start: 2 }), a, FPS, 200, 'N'), null)
  const d = duplicateText(text('T', { locked: true }), 'T9')
  assert.deepEqual([d.id, d.name, d.locked], ['T9', 'T copy', undefined])
})
