/**
 * Defence in depth for library:combine — sourceRoot must be a remembered Library.
 * Does not import src/main/library/combine.ts (that graph pulls images.ts, which
 * strip-only Node cannot load); covers the pure path check + source wiring instead.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { findKnownLibrary } from '../src/shared/knownLibraries'

const src = (p: string): string => readFileSync(p, 'utf8')

/** Same predicate startCombineJob uses (resolve + findKnownLibrary / samePath). */
function isKnownSource(sourceRoot: string, knownRoots: string[]): boolean {
  const resolved = path.resolve(sourceRoot)
  const list = knownRoots.map((p) => ({ path: path.resolve(p), name: '', lastOpened: '' }))
  return !!findKnownLibrary(list, resolved)
}

test('unknown sourceRoot fails the known-library check', () => {
  assert.equal(isKnownSource('C:\\Not\\On\\The\\List', ['C:\\Libs\\Main', 'D:\\Other\\Lib']), false)
})

test('remembered sourceRoot passes the known-library check (case-insensitive)', () => {
  assert.equal(isKnownSource('c:\\libs\\main', ['C:\\Libs\\Main']), true)
})

test('combine.ts rejects unknown source with the same plain error as library:close', () => {
  const combine = src('src/main/library/combine.ts')
  assert.match(combine, /function combineUnknownSourceError/)
  assert.match(combine, /That Library is not on the list\./)
  assert.match(combine, /const unknown = combineUnknownSourceError\(sourceRoot, opts\.knownRoots\)/)
  assert.match(combine, /if \(unknown\) return \{ ok: false, error: unknown \}/)
})

test('library:combine handler passes knownRoots from the profile roster', () => {
  const index = src('src/main/index.ts')
  const handler = index.slice(index.indexOf("handle('library:combine'"), index.indexOf("handle('library:combineReport'"))
  assert.match(handler, /normalizeKnownLibraries\(current\.knownLibraries, current\.libraryDir\)/)
  assert.match(handler, /knownRoots:\s*known\.map\(\(k\) => k\.path\)/)
})
