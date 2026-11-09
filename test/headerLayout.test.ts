import assert from 'node:assert/strict'
import test from 'node:test'
import { headerLayout, rightItems, HEADER_WIDTHS, RIGHT_HIDE_ORDER, type HeaderLayoutInput, type HeaderWorkspace } from '../src/shared/headerLayout'

const base = (o: Partial<HeaderLayoutInput> = {}): HeaderLayoutInput => ({
  width: 1280,
  workspace: 'montage',
  mode: 'advanced',
  menus: 8,
  dev: true,
  assistant: true,
  nameWidth: 180,
  reserveRight: 140,
  tools: [],
  ...o
})
const tools = (n: number, w = 70): { id: string; width: number }[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, width: w }))

test('menu row stays the full bar at 1024+ wide when the studio switcher is not in row 1', () => {
  for (const width of [1024, 1100, 1280]) {
    const l = headerLayout(base({ width, menus: 9, studioSwitch: false }))
    assert.equal(l.menu, 'full', `width ${width}`)
  }
})

test('right cluster per workspace', () => {
  assert.deepEqual(rightItems('montage', true), ['undo', 'mode', 'estimate', 'export', 'assistant'])
  assert.deepEqual(rightItems('split', false), ['undo', 'estimate'])
  for (const w of ['library', 'convert', 'jobs', 'browser'] as HeaderWorkspace[]) assert.deepEqual(rightItems(w, false), ['undo'])
})

test('wide windows keep everything on two rows', () => {
  for (const [width, n] of [[1280, 2], [1920, 7]]) {
    const l = headerLayout(base({ width, tools: tools(n) }))
    assert.equal(l.rows, 2)
    assert.equal(l.menu, 'full')
    assert.equal(l.showName, true)
    assert.deepEqual(l.rightOverflow, [])
    assert.equal(l.tools.length, n)
    assert.equal(l.toolsRow, 2)
  }
})

test('tools that do not fit beside the tabs go into More from the right; never a third row (header <= 56 px)', () => {
  const l = headerLayout(base({ width: 1280, tools: tools(8, 90) }))
  assert.equal(l.rows, 2)
  assert.equal(l.toolsRow, 2)
  assert.ok(l.toolsOverflow.length > 0)
  assert.equal(l.tools.length + l.toolsOverflow.length, 8)
  // order kept: what stays is a prefix, what leaves is the tail
  assert.deepEqual([...l.tools, ...l.toolsOverflow], tools(8).map((t) => t.id))
})

test('narrow windows: right items give way in order, essentials stay', () => {
  const l = headerLayout(base({ width: 1000 }))
  assert.ok(l.rightOverflow.length > 0)
  assert.ok(l.right.includes('undo') && l.right.includes('export'))
  assert.equal(l.rightOverflow[0], 'mode')
  const tiny = headerLayout(base({ width: 800 }))
  assert.ok(tiny.right.includes('undo') && tiny.right.includes('export'))
  assert.equal(tiny.rightOverflow[0], 'mode')
  assert.notEqual(tiny.tabs, 'full')
})

test('the export estimate stays visible at every width >= 1024; tools give way first', () => {
  for (const width of [1024, 1100, 1280, 1366, 1440, 1920])
    for (const n of [0, 6, 14]) {
      const l = headerLayout(base({ width, tools: tools(n, 90) }))
      assert.ok(l.right.includes('estimate'), `estimate @${width} with ${n} tools`)
      assert.ok(!l.rightOverflow.includes('estimate'))
      assert.equal(l.tools.length + l.toolsOverflow.length, n)
    }
  assert.deepEqual(RIGHT_HIDE_ORDER, ['mode', 'assistant', 'estimate'])
})

test('row 2 never overflows at 640/800/1100/1280/1920 CSS px, in every workspace', () => {
  const W = HEADER_WIDTHS
  for (const workspace of ['montage', 'library', 'convert', 'split', 'jobs', 'browser'] as HeaderWorkspace[])
    for (const width of [550, 640, 800, 1100, 1280, 1920]) {
      const l = headerLayout(base({ width, workspace, tools: tools(6) }))
      const right = l.right.reduce((a, k) => a + W.right[k] + W.gap, 0) + (l.rightOverflow.length || l.toolsOverflow.length ? W.more + W.gap : 0)
      const row2 = W.tabsWidth[l.tabs] + W.gap + right + (l.tools.length ? l.tools.length * (70 + W.gap) + W.divider : 0)
      assert.ok(row2 <= width - W.padding, `${workspace} @${width}: ${row2} > ${width - W.padding}`)
    }
  const at640 = headerLayout(base({ width: 640 }))
  assert.ok(at640.right.includes('export') && at640.right.includes('undo'))
  assert.equal(at640.menu, 'compact')
  assert.equal(headerLayout(base({ width: 1280 })).tabs, 'full')
  assert.equal(headerLayout(base({ width: 1280, tools: [] })).rows, 2)
})

test('row 1: the name goes first, then the menus become one compact button; Lock never leaves', () => {
  const mid = headerLayout(base({ width: 940, reserveRight: 140 }))
  assert.equal(mid.menu, 'full')
  assert.equal(mid.showName, false)
  // Owner rule: extra menus overflow into a trailing "…" menu; the whole row becomes one button only when under two menus fit.
  const small = headerLayout(base({ width: 760 }))
  assert.equal(small.menu, 'full')
  assert.ok(small.menusShown >= 2 && small.menusShown < 8)
  assert.equal(headerLayout(base({ width: 400 })).menu, 'compact')
  assert.equal(headerLayout(base({ width: 1280, menus: 15 })).menu, 'full')
  assert.ok(headerLayout(base({ width: 1280, menus: 15 })).menusShown < 15)
})

test('many tools at 800: some stay, the rest are all in More, nothing is lost', () => {
  const l = headerLayout(base({ width: 800, tools: tools(14, 90) }))
  assert.equal(l.rows, 2)
  assert.equal(l.tools.length + l.toolsOverflow.length, 14)
  assert.ok(l.toolsOverflow.length > 0)
})

test('every workspace at 800/1000/1280/1920 gives a sane result', () => {
  for (const workspace of ['montage', 'library', 'convert', 'split', 'jobs', 'browser'] as HeaderWorkspace[])
    for (const width of [800, 1000, 1280, 1920]) {
      const l = headerLayout(base({ width, workspace, tools: tools(5) }))
      assert.ok(l.rows === 2 || l.rows === 3)
      assert.equal(l.tools.length + l.toolsOverflow.length, 5)
      assert.equal(new Set([...l.right, ...l.rightOverflow]).size, l.right.length + l.rightOverflow.length)
    }
})
