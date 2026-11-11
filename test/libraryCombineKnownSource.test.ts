/**
 * Defence in depth for library:combine — sourceRoot must be a remembered Library, and
 * undo only removes ids while the job's destination is still the active Library.
 * combine.ts itself pulls images.ts (not loadable by strip-only Node), so the decisions
 * live in combineGuard.ts (tested directly) and the wiring is checked in source.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { combineUndoDestError, combineUnknownSourceError } from '../src/main/library/combineGuard'

const src = (p: string): string => readFileSync(p, 'utf8')

test('unknown sourceRoot is refused', () => {
  assert.equal(combineUnknownSourceError('C:\\Not\\On\\The\\List', ['C:\\Libs\\Main', 'D:\\Other\\Lib']), 'That Library is not on the list.')
  assert.equal(combineUnknownSourceError('', ['C:\\Libs\\Main']), 'That Library is not on the list.')
  assert.equal(combineUnknownSourceError('C:\\Libs\\Main', []), 'That Library is not on the list.')
})

test('remembered sourceRoot is accepted (case-insensitive)', () => {
  assert.equal(combineUnknownSourceError('c:\\libs\\main', ['C:\\Libs\\Main']), null)
})

test('undo is refused after a Library switch, allowed on the destination', () => {
  assert.match(combineUndoDestError('C:\\Libs\\Dest', 'C:\\Libs\\Other') ?? '', /Open the Library the items were added to/)
  assert.match(combineUndoDestError('C:\\Libs\\Dest', null) ?? '', /Open the Library/)
  assert.equal(combineUndoDestError('C:\\Libs\\Dest', 'c:/libs/dest'), null)
})

test('combine.ts wires both guards before doing anything', () => {
  const combine = src('src/main/library/combine.ts')
  assert.match(combine, /const unknown = combineUnknownSourceError\(sourceRoot, opts\.knownRoots\)/)
  assert.match(combine, /if \(unknown\) return \{ ok: false, error: unknown \}/)
  const undo = combine.slice(combine.indexOf('export async function removeCombineAdded'), combine.indexOf('export async function startCombineJob'))
  const guardAt = undo.indexOf('combineUndoDestError(j.destRoot, active?.root)')
  assert.ok(guardAt > 0, 'undo checks the active Library')
  assert.ok(guardAt < undo.indexOf('removeAddedHandler(j.report.addedIds)'), 'check runs before any removal')
  assert.match(undo, /if \(wrongDest\) return \{ removed: 0, error: wrongDest \}/)
})

test('library:combine handler passes knownRoots from the profile roster', () => {
  const index = src('src/main/index.ts')
  const handler = index.slice(index.indexOf("handle('library:combine'"), index.indexOf("handle('library:combineReport'"))
  assert.match(handler, /normalizeKnownLibraries\(current\.knownLibraries, current\.libraryDir\)/)
  assert.match(handler, /knownRoots:\s*known\.map\(\(k\) => k\.path\)/)
})
