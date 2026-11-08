import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DENSITY_LIMITS,
  FILL_MAX,
  GROUP_HEADER_H,
  GROUP_ORDER,
  GROUP_SUMMARY_H,
  fillRowHeight,
  groupAt,
  layoutGroups,
  bottomLayout,
  mergeSpans,
  panelSpace,
  rowHeight,
  stepRowHeight,
  type GroupId,
  type GroupInput
} from '../src/shared/timelineLayout'

test('fillRowHeight: 16 panels in a tall window grow past the density maximum', () => {
  assert.equal(rowHeight(16, 650, 'normal'), 24)
  assert.equal(fillRowHeight(16, 650, 'normal'), 34)
  assert.equal(fillRowHeight(16, 500, 'normal'), 31)
  assert.equal(fillRowHeight(1, 650, 'normal'), FILL_MAX.normal)
})

test('mergeSpans: sorts, merges overlapping and touching spans, drops bad input', () => {
  assert.deepEqual(mergeSpans([]), [])
  assert.deepEqual(
    mergeSpans([
      { from: 5, to: 7 },
      { from: 0, to: 2 },
      { from: 2, to: 3 },
      { from: 6, to: 6.5 },
      { from: NaN, to: 9 },
      { from: 4, to: 4 }
    ]),
    [
      { from: 0, to: 3 },
      { from: 5, to: 7 }
    ]
  )
  assert.deepEqual(mergeSpans([{ from: 0, to: 1 }, { from: 1.2, to: 2 }], 0.5), [{ from: 0, to: 2 }])
})

test('bottomLayout: Music, Overlays, Text stack upward from the bottom edge', () => {
  const l = bottomLayout(400, { music: 22, overlays: 34, text: 50 })
  assert.equal(l.text, 350)
  assert.equal(l.textHdr, 350 - GROUP_HEADER_H)
  assert.equal(l.ov, l.textHdr - 34)
  assert.equal(l.ovHdr, l.ov - GROUP_HEADER_H)
  assert.equal(l.music, l.ovHdr - 22)
  assert.equal(l.total, 3 * GROUP_HEADER_H + 22 + 34 + 50)
  // Folded (summary strips) or empty groups only shrink their bodies; the headers stay.
  const f = bottomLayout(400, { music: GROUP_SUMMARY_H, overlays: 0, text: GROUP_SUMMARY_H })
  assert.equal(f.total, 3 * GROUP_HEADER_H + 2 * GROUP_SUMMARY_H)
  assert.equal(f.ov, f.textHdr)
  assert.equal(bottomLayout(NaN, { music: 0, overlays: 0, text: 0 }).total, 3 * GROUP_HEADER_H)
})

test('bottomLayout: hidden empty groups take no space; the add row sits under the stack', () => {
  const l = bottomLayout(400, { music: 22, overlays: 0, text: 0 }, { overlays: true, text: true }, 16)
  assert.equal(l.text, 384)
  assert.equal(l.textHdr, l.text)
  assert.equal(l.ovHdr, l.ov)
  assert.equal(l.total, 16 + GROUP_HEADER_H + 22)
  assert.equal(bottomLayout(400, { music: 22, overlays: 0, text: 0 }, { music: true, overlays: true, text: true }, 16).total, 16)
})

test('group summary spans for music, text and overlays merge overlapping time', () => {
  assert.deepEqual(
    mergeSpans([
      { from: 0, to: 30 },
      { from: 20, to: 40 },
      { from: 60, to: 70 }
    ]),
    [
      { from: 0, to: 40 },
      { from: 60, to: 70 }
    ]
  )
})

test('Panels header hit test: header, then body, in the stack', () => {
  const l = layoutGroups([{ id: 'panels', contentH: 96, collapsed: false, count: 4 }], 0, 40)
  assert.deepEqual(groupAt(l, 40), { id: 'panels', part: 'header' })
  assert.deepEqual(groupAt(l, 40 + GROUP_HEADER_H), { id: 'panels', part: 'body' })
  const f = layoutGroups([{ id: 'panels', contentH: 96, collapsed: true, count: 4 }], 0, 40)
  assert.equal(f.boxes[0].bodyH, GROUP_SUMMARY_H)
  assert.equal(groupAt(f, 40 + GROUP_HEADER_H + GROUP_SUMMARY_H), null)
})

test('fillRowHeight: never below rowHeight, minimum wins with many rows', () => {
  for (const d of ['compact', 'normal', 'large'] as const) {
    for (const n of [0, 1, 3, 16, 64]) {
      for (const h of [0, 100, 400, 800, NaN]) assert.ok(fillRowHeight(n, h, d) >= rowHeight(n, h, d))
    }
    assert.equal(fillRowHeight(64, 600, d), rowHeight(64, 600, d))
    assert.ok(fillRowHeight(3, 5000, d) <= FILL_MAX[d])
  }
})

const open = (id: GroupId, count: number, rowH: number, headerH?: number): GroupInput => ({
  id,
  count,
  contentH: count * rowH,
  collapsed: false,
  headerH
})

const sample = (collapsed: Partial<Record<GroupId, boolean>> = {}): GroupInput[] =>
  [open('panels', 16, 24), open('music', 1, 22), open('text', 3, 16), open('backgrounds', 1, 20), open('overlays', 2, 16)].map((g) => ({
    ...g,
    collapsed: collapsed[g.id] ?? false
  }))

test('layoutGroups: all open stacks contiguously in order and sums the heights', () => {
  const l = layoutGroups(sample(), 800)
  assert.deepEqual(l.boxes.map((b) => b.id), [...GROUP_ORDER])
  let y = 0
  for (const b of l.boxes) {
    assert.equal(b.y, y)
    assert.equal(b.bodyY, b.y + GROUP_HEADER_H)
    y += b.h
  }
  assert.equal(l.h, 16 * 24 + 22 + 48 + 20 + 32 + 5 * GROUP_HEADER_H)
  assert.equal(l.slack, Math.max(0, 800 - l.h))
})

test('layoutGroups: header-less groups (legacy bands) match the plain A2 sums', () => {
  const l = layoutGroups(sample().map((g) => ({ ...g, headerH: 0 })), 0, 70)
  assert.equal(l.boxes[0].y, 70)
  assert.equal(l.h, 70 + 16 * 24 + 22 + 48 + 20 + 32)
})

test('layoutGroups: every collapse combination', () => {
  const ids = GROUP_ORDER
  for (let m = 0; m < 1 << ids.length; m++) {
    const c: Partial<Record<GroupId, boolean>> = {}
    ids.forEach((id, i) => (c[id] = !!(m & (1 << i))))
    const l = layoutGroups(sample(c), 0)
    let expect = 0
    for (const g of sample(c)) expect += GROUP_HEADER_H + (g.collapsed ? GROUP_SUMMARY_H : g.contentH)
    assert.equal(l.h, expect)
    for (const b of l.boxes) assert.equal(b.collapsed, !!c[b.id])
  }
})

test('layoutGroups: empty groups take no body and cannot be collapsed', () => {
  const l = layoutGroups([{ id: 'text', count: 0, contentH: 99, collapsed: true }, open('panels', 0, 24)])
  for (const b of l.boxes) {
    assert.equal(b.bodyH, 0)
    assert.equal(b.collapsed, false)
  }
})

test('layoutGroups: 64 panels, bad numbers, missing groups', () => {
  const l = layoutGroups([open('panels', 64, 12), { id: 'music', count: NaN, contentH: NaN, collapsed: false, headerH: NaN }], NaN, NaN)
  assert.equal(l.boxes[0].bodyH, 64 * 12)
  assert.ok(Number.isFinite(l.h) && l.slack === 0)
  assert.equal(layoutGroups([]).h, 0)
})

test('groupAt: every drawn rect hit-tests to itself and the stack edges are outside', () => {
  for (const c of [{}, { panels: true }, { text: true, overlays: true }]) {
    const l = layoutGroups(sample(c))
    for (const b of l.boxes) {
      assert.deepEqual(groupAt(l, b.headerY), { id: b.id, part: 'header' })
      assert.deepEqual(groupAt(l, b.headerY + b.headerH - 1), { id: b.id, part: 'header' })
      if (b.bodyH) {
        assert.deepEqual(groupAt(l, b.bodyY), { id: b.id, part: 'body' })
        assert.deepEqual(groupAt(l, b.bodyY + b.bodyH - 1), { id: b.id, part: 'body' })
      }
    }
    assert.equal(groupAt(l, -1), null)
    assert.equal(groupAt(l, l.h), null)
    assert.equal(groupAt(l, NaN), null)
  }
})

test('rowHeight: few panels in a tall window use the density maximum', () => {
  assert.equal(rowHeight(1, 600, 'normal'), 24)
  assert.equal(rowHeight(3, 600, 'compact'), 16)
  assert.equal(rowHeight(3, 600, 'large'), 40)
})

test('rowHeight: rows share the space and never go below the minimum', () => {
  assert.equal(rowHeight(8, 160, 'normal'), 20)
  assert.equal(rowHeight(16, 400, 'normal'), 24)
  assert.equal(rowHeight(64, 600, 'normal'), 12)
  assert.equal(rowHeight(64, 600, 'compact'), 10)
  assert.equal(rowHeight(64, 600, 'large'), 18)
})

test('rowHeight: short window gives the readable minimum', () => {
  for (const d of ['compact', 'normal', 'large'] as const) {
    assert.equal(rowHeight(8, 40, d), DENSITY_LIMITS[d].min)
    assert.equal(rowHeight(8, 0, d), DENSITY_LIMITS[d].min)
  }
})

test('rowHeight: zero rows, bad numbers, unknown density', () => {
  assert.equal(rowHeight(0, 100, 'normal'), 24 > 100 ? 100 : 24)
  assert.equal(rowHeight(NaN, NaN, 'normal'), 12)
  assert.equal(rowHeight(4, -50, 'normal'), 12)
  assert.equal(rowHeight(4, 1000, 'bogus' as never), 24)
})

test('rowHeight is monotonic in space and in density', () => {
  for (const n of [1, 8, 16, 64]) {
    let prev = 0
    for (let h = 0; h <= 2000; h += 50) {
      const v = rowHeight(n, h, 'normal')
      assert.ok(v >= prev)
      prev = v
    }
    assert.ok(rowHeight(n, 800, 'compact') <= rowHeight(n, 800, 'normal'))
    assert.ok(rowHeight(n, 800, 'normal') <= rowHeight(n, 800, 'large'))
  }
})

test('stepRowHeight keeps the absolute bounds', () => {
  assert.equal(stepRowHeight(24, 0), 24)
  assert.equal(stepRowHeight(24, -20), 8)
  assert.equal(stepRowHeight(24, 20), 160)
  assert.equal(stepRowHeight(24, NaN), 24)
})

test('panelSpace is never negative', () => {
  assert.equal(panelSpace(500, 100, 60), 340)
  assert.equal(panelSpace(0, 100, 60), 0)
  assert.equal(panelSpace(NaN, 100, 60), 0)
})
