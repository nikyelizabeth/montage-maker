import assert from 'node:assert/strict'
import test from 'node:test'
import { headerLayout, rightItems, HEADER_WIDTHS, type HeaderLayoutInput, type HeaderWorkspace } from '../src/shared/headerLayout'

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
  assert.equal(l.rightOverflow[0], 'estimate')
  const tiny = headerLayout(base({ width: 800 }))
  assert.deepEqual(tiny.right, ['undo', 'export', 'assistant'])
  assert.deepEqual(tiny.rightOverflow, ['estimate', 'mode'])
  assert.equal(tiny.tabs, 'compact')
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
  const small = headerLayout(base({ width: 760 }))
  assert.equal(small.menu, 'compact')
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
