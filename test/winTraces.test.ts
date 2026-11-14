import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRecentsCleaner, markNotIndexed, notIndexedArgs, resetNotIndexed } from '../src/main/winTraces'

test('attrib +I is issued once per folder, only on Windows, for sane paths', () => {
  resetNotIndexed()
  const calls: Array<[string, string[]]> = []
  const run = (f: string, a: string[]): void => void calls.push([f, a])
  assert.equal(markNotIndexed('C:\\Lib', 'linux', run), false)
  assert.equal(markNotIndexed('', 'win32', run), false)
  assert.equal(markNotIndexed('C:\\Lib\nx', 'win32', run), false)
  assert.equal(markNotIndexed('C:\\Lib', 'win32', run), true)
  assert.equal(markNotIndexed('c:\\lib', 'win32', run), false, 'same folder (case-insensitive)')
  assert.deepEqual(calls, [['attrib', ['+I', '/D', 'C:\\Lib']]])
  assert.deepEqual(notIndexedArgs('D:\\x'), ['+I', '/D', 'D:\\x'])
  resetNotIndexed()
})

test('a failing runner never throws', () => {
  resetNotIndexed()
  assert.equal(markNotIndexed('C:\\A', 'win32', () => { throw new Error('nope') }), false)
  resetNotIndexed()
})

test('recent items are cleared once, when the last protected area locks', () => {
  let n = 0
  const c = createRecentsCleaner(() => void n++)
  c(false)
  c(true)
  c(true)
  assert.equal(n, 0, 'nothing while open')
  c(false)
  assert.equal(n, 1)
  c(false)
  assert.equal(n, 1, 'not again while locked')
  c(true)
  c(false)
  assert.equal(n, 2)
  const bad = createRecentsCleaner(() => { throw new Error('x') })
  bad(true)
  bad(false) // must not throw
})
