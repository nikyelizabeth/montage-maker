import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  freeProjectName,
  planRename,
  PROJECT_EXTENSIONS,
  projectBaseName,
  projectExtensionOf,
  projectFileFor,
  projectNameOf,
  projectNameProblem,
  renamedRecent,
  TYPED_PROJECT_EXTENSIONS
} from '../src/shared/projectName'
import { emptyIndex, recordUse, renameUse, type DomainIndex } from '../src/shared/library'
import * as store from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

test('names: typed names are used as is; invalid characters, reserved and empty names are refused', () => {
  assert.equal(projectNameProblem('Summer 2026'), null)
  assert.equal(projectNameProblem('  Trip  '), null)
  assert.equal(projectNameProblem('Café · été (2)'), null)
  assert.match(projectNameProblem('')!, /Type a name/)
  assert.match(projectNameProblem('   ')!, /Type a name/)
  for (const c of ['<', '>', ':', '"', '/', '\\', '|', '?', '*']) assert.match(projectNameProblem(`a${c}b`)!, /can't contain/, c)
  assert.match(projectNameProblem('a\u0007b')!, /control characters/)
  assert.match(projectNameProblem('name.')!, /end with a dot/)
  assert.match(projectNameProblem('CON')!, /reserved/)
  assert.match(projectNameProblem('lpt1.txt')!, /reserved/)
  assert.equal(projectNameProblem('console'), null)
  assert.match(projectNameProblem('x'.repeat(151))!, /at most 150/)
})

test('names: display strips project extensions; typed .montage is not doubled on rename', () => {
  assert.deepEqual([...PROJECT_EXTENSIONS], ['.montage.json', '.json'])
  assert.ok(TYPED_PROJECT_EXTENSIONS.includes('.montage'))
  assert.equal(projectNameOf('C:\\P\\Trip.montage.json'), 'Trip')
  assert.equal(projectNameOf('C:/P/Old.json'), 'Old')
  assert.equal(projectNameOf('C:\\P\\Holiday.montage.json'), 'Holiday')
  assert.equal(projectBaseName('Holiday'), 'Holiday')
  assert.equal(projectBaseName('Holiday.montage'), 'Holiday')
  assert.equal(projectBaseName('Holiday.montage.json'), 'Holiday')
  assert.equal(projectBaseName('  Holiday.JSON  '), 'Holiday')
  assert.equal(projectExtensionOf('C:\\P\\Trip.montage.json'), '.montage.json')
  assert.equal(projectExtensionOf('C:/P/Old.json'), '.json')
  assert.equal(projectFileFor('C:\\P\\Trip.montage.json', ' Holiday '), 'C:\\P\\Holiday.montage.json')
  assert.equal(projectFileFor('C:\\P\\Trip.montage.json', 'Holiday.montage'), 'C:\\P\\Holiday.montage.json')
  assert.equal(projectFileFor('C:\\P\\Trip.montage.json', 'Holiday.montage.json'), 'C:\\P\\Holiday.montage.json')
  assert.equal(projectFileFor('C:/P/Old.json', 'New'), 'C:/P/New.json')
  assert.equal(projectFileFor('C:/P/Old.json', 'New.json'), 'C:/P/New.json')
  assert.equal(projectFileFor('C:\\P\\Odd.JSON', 'New'), 'C:\\P\\New.JSON')
  assert.equal(projectNameProblem('Holiday.montage'), null)
  assert.match(projectNameProblem('.montage')!, /Type a name/)
})

test('rename plan: free names move, taken names are refused with "Name (2)", case-only is a rename of the same file', () => {
  const disk = new Set(['c:\\p\\trip.montage.json', 'c:\\p\\holiday.montage.json', 'c:\\p\\holiday (2).montage.json'])
  const exists = (f: string): boolean => disk.has(f.toLowerCase())
  const file = 'C:\\P\\Trip.montage.json'
  assert.deepEqual(planRename(file, 'Beach', exists), { kind: 'move', to: 'C:\\P\\Beach.montage.json' })
  assert.deepEqual(planRename(file, 'Beach.montage', exists), { kind: 'move', to: 'C:\\P\\Beach.montage.json' })
  assert.deepEqual(planRename(file, 'Trip', exists), { kind: 'same' })
  assert.deepEqual(planRename(file, 'Trip.montage', exists), { kind: 'same' })
  assert.deepEqual(planRename(file, 'TRIP', exists), { kind: 'case', to: 'C:\\P\\TRIP.montage.json' })
  const taken = planRename(file, 'Holiday', exists)
  assert.equal(taken.kind, 'refused')
  assert.equal(taken.kind === 'refused' && taken.suggestion, 'Holiday (3)')
  assert.match(taken.kind === 'refused' ? taken.error : '', /already in that folder/)
  const takenTyped = planRename(file, 'Holiday.montage', exists)
  assert.equal(takenTyped.kind, 'refused')
  assert.equal(takenTyped.kind === 'refused' && takenTyped.suggestion, 'Holiday (3)')
  const bad = planRename(file, 'a/b', exists)
  assert.equal(bad.kind, 'refused')
  assert.equal(bad.kind === 'refused' && bad.suggestion, undefined)
  assert.equal(freeProjectName('Holiday (2)', () => false), 'Holiday (2)')
  // Legacy .json projects keep .json; typed .json / .montage is stripped, not doubled.
  assert.deepEqual(planRename('C:\\P\\Old.json', 'New.montage', exists), { kind: 'move', to: 'C:\\P\\New.json' })
  assert.deepEqual(planRename('C:\\P\\Old.json', 'New.json', exists), { kind: 'move', to: 'C:\\P\\New.json' })
})

test('rename plan: the recent list keeps its order with the new file in the old one’s place', () => {
  const from = 'C:\\P\\Trip.montage.json'
  const to = 'C:\\P\\Beach.montage.json'
  assert.deepEqual(renamedRecent(['C:\\a.json', 'c:\\p\\trip.montage.json', 'C:\\b.json'], from, to), ['C:\\a.json', to, 'C:\\b.json'])
  // An old entry for the new name is not listed twice.
  assert.deepEqual(renamedRecent([from, 'C:\\a.json', to], from, to), [to, 'C:\\a.json'])
  assert.deepEqual(renamedRecent(['C:\\a.json'], from, to), ['C:\\a.json'])
})

test('an unsaved project keeps the name it was given until it is saved or another project is loaded', () => {
  const p = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  store.load(p, null)
  const rev = store.getState().revision
  store.setName('  Beach  ')
  assert.equal(store.getState().name, 'Beach')
  assert.equal(store.getState().dirty, false)
  assert.ok(store.getState().revision > rev)
  store.markSaved('C:\\P\\Beach.montage.json')
  assert.equal(store.getState().name, null)
  store.setName('X')
  store.load(p, null)
  assert.equal(store.getState().name, null)
})

test('rename plan: recorded Library uses follow the file, in every open area that had them', () => {
  const plain: DomainIndex = { ...emptyIndex(null), assets: [{ id: 'a1' } as never] }
  const prot: DomainIndex = { ...emptyIndex('d1'), assets: [{ id: 'a2' } as never] }
  const other: DomainIndex = { ...emptyIndex('d2'), assets: [{ id: 'a3' } as never] }
  const from = 'C:\\P\\Trip.montage.json'
  const to = 'C:\\P\\Beach.montage.json'
  recordUse([plain, prot, other], { path: from, name: 'Trip', assetIds: ['a1', 'a2'] })
  recordUse([plain], { path: to, name: 'Beach', assetIds: ['a1'] })
  const changed = renameUse([plain, prot, other], 'c:\\p\\trip.montage.json', to, 'Beach')
  assert.deepEqual(changed, [null, 'd1'])
  assert.deepEqual(
    plain.references.map((r) => [r.path, r.name, r.assetIds]),
    [[to, 'Beach', ['a1']]]
  )
  assert.deepEqual(
    prot.references.map((r) => [r.path, r.name, r.assetIds]),
    [[to, 'Beach', ['a2']]]
  )
  assert.equal(other.references.length, 0)
  assert.deepEqual(renameUse([plain], from, to, 'Beach'), [])
})
