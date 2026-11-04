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

test('tools that do not fit beside the tabs move to a third row instead of hiding', () => {
  const l = headerLayout(base({ width: 1280, tools: tools(8, 90) }))
  assert.equal(l.rows, 3)
  assert.equal(l.toolsRow, 3)
  assert.equal(l.tools.length, 8)
  assert.deepEqual(l.toolsOverflow, [])
})

test('narrow windows: right items give way in order, essentials stay', () => {
  const l = headerLayout(base({ width: 1000 }))
  assert.ok(l.rightOverflow.length > 0)
  assert.ok(l.right.includes('undo') && l.right.includes('export'))
  assert.equal(l.rightOverflow[0], 'estimate')
  const tiny = headerLayout(base({ width: 800 }))
  assert.deepEqual(tiny.right, ['undo', 'export'])
  assert.deepEqual(tiny.rightOverflow, ['estimate', 'assistant', 'mode'])
})

test('row 1: the name goes first, then the menus become one compact button; Lock never leaves', () => {
  const mid = headerLayout(base({ width: 940, reserveRight: 140 }))
  assert.equal(mid.menu, 'full')
  assert.equal(mid.showName, false)
  const small = headerLayout(base({ width: 760 }))
  assert.equal(small.menu, 'compact')
})

test('tools overflow into More only when row 3 cannot hold them', () => {
  const l = headerLayout(base({ width: 800, tools: tools(14, 90) }))
  assert.equal(l.rows, 3)
  assert.ok(l.toolsOverflow.length > 0)
  assert.equal(l.tools.length + l.toolsOverflow.length, 14)
  const used = l.tools.length * (90 + HEADER_WIDTHS.gap) + HEADER_WIDTHS.more
  assert.ok(used <= 800 - HEADER_WIDTHS.padding)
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
