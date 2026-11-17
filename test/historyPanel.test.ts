import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isHistoryOpen, setHistoryOpen } from '../src/renderer/src/store/historyPanel'
import * as store from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const items = (n: number, from = 0): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${from + i}`,
    path: `C:/x/${from + i}.jpg`,
    name: `${from + i}.jpg`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 10,
    height: 10,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: []
  }))

function fresh(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(5) }, 'C:/p.montage.json')
  store.edit('seed', (d) => void (d.media = items(5) as never))
  store.markSaved('C:/p.montage.json')
}

test('getHistory lists named steps with times; tip is newest undo', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const h = store.getHistory()
  assert.deepEqual(h.undo.map((s) => s.label), ['seed', 'A', 'B', 'C'])
  assert.equal(h.redo.length, 0)
  assert.ok(h.undo.every((s) => typeof s.id === 'number' && s.at > 0))
  assert.equal(store.getState().undoLabel, 'C')
})

test('jumpTo undoes N steps to a named point; redo stack fills', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  assert.equal(store.jumpTo(a.id), true)
  assert.equal(store.getState().project.render.photoDuration, 4)
  assert.equal(store.getState().undoLabel, 'A')
  assert.deepEqual(store.getHistory().redo.map((s) => s.label), ['C', 'B'])
})

test('jumpTo redoes forward to a greyed redo step', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.edit('C', (d) => void (d.render.photoDuration = 6))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  store.jumpTo(a.id)
  const c = store.getHistory().redo.find((s) => s.label === 'C')!
  assert.equal(store.jumpTo(c.id), true)
  assert.equal(store.getState().project.render.photoDuration, 6)
  assert.equal(store.getState().undoLabel, 'C')
  assert.equal(store.getHistory().redo.length, 0)
})

test('a new edit after a jump clears redo', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  const a = store.getHistory().undo.find((s) => s.label === 'A')!
  store.jumpTo(a.id)
  assert.ok(store.getHistory().redo.length > 0)
  store.edit('D', (d) => void (d.render.photoDuration = 9))
  assert.equal(store.getHistory().redo.length, 0)
  assert.deepEqual(store.getHistory().undo.map((s) => s.label), ['seed', 'A', 'D'])
})

test('edit options and location provider store location on the step', () => {
  fresh()
  store.setHistoryLocationProvider(() => ({ studio: 'video', sceneId: 's1', clipKeys: ['s1/p0/c0'] }))
  store.edit('Locate me', (d) => void (d.render.audioFadeOut = 1.25))
  store.setHistoryLocationProvider(null)
  const step = store.getHistory().undo.at(-1)!
  assert.equal(step.label, 'Locate me')
  assert.deepEqual(step.location, { studio: 'video', sceneId: 's1', clipKeys: ['s1/p0/c0'] })
  store.edit('Explicit', (d) => void (d.render.audioFadeOut = 1.5), { location: { studio: 'music', trackIds: ['t1'] } })
  assert.deepEqual(store.getHistory().undo.at(-1)!.location, { studio: 'music', trackIds: ['t1'] })
})

test('jumpTo unknown id returns false', () => {
  fresh()
  assert.equal(store.jumpTo(999999), false)
})

test('H5 load clears undo and redo (session boundary / lock path)', () => {
  fresh()
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  assert.ok(store.getHistory().undo.length >= 2)
  store.load(store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 }), null)
  assert.deepEqual(store.getHistory().undo, [])
  assert.deepEqual(store.getHistory().redo, [])
  assert.equal(store.getState().undoLabel, null)
  assert.equal(store.getState().redoLabel, null)
})

test('H6 SessionData / project JSON shape has no undo stack fields', () => {
  fresh()
  store.edit('Named', (d) => void (d.render.photoDuration = 7))
  const session = {
    version: 3 as const,
    project: store.getState().project,
    filePath: store.getState().filePath,
    dirty: store.getState().dirty,
    savedAt: Date.now(),
    protection: store.getState().protection
  }
  const sessionKeys = Object.keys(session).sort()
  assert.deepEqual(sessionKeys, ['dirty', 'filePath', 'project', 'protection', 'savedAt', 'version'])
  for (const banned of ['undo', 'redo', 'past', 'future', 'history', 'undoLabel', 'redoLabel']) {
    assert.equal(banned in session, false, `session must not carry ${banned}`)
    assert.equal(banned in (session.project as object), false, `project must not carry ${banned}`)
  }
  const wire = JSON.parse(JSON.stringify(session)) as typeof session
  assert.equal('undo' in wire, false)
  assert.equal('past' in wire.project, false)
})

test('H7 protection stays outside undo/redo and history jumps', () => {
  fresh()
  const record = {
    id: 'b'.repeat(32),
    kind: 'project' as const,
    parent: null,
    wrap: { kdf: { N: 1024, r: 8, p: 1 }, salt: '', iv: '', tag: '', data: '' },
    createdAt: '',
    changedAt: ''
  }
  store.setProtection(record)
  store.edit('A', (d) => void (d.render.photoDuration = 4))
  store.edit('B', (d) => void (d.render.photoDuration = 5))
  store.undo()
  assert.equal(store.getState().protection, record)
  store.redo()
  assert.equal(store.getState().protection, record)
  const tip = store.getHistory().undo.at(-1)!
  const first = store.getHistory().undo[0]!
  store.jumpTo(first.id)
  assert.equal(store.getState().protection, record)
  store.jumpTo(tip.id)
  assert.equal(store.getState().protection, record)
})

test('H8 op-style batch label appears as the named history step', () => {
  fresh()
  store.edit('Move clip', (d) => void (d.render.photoDuration = 3.5))
  assert.equal(store.getHistory().undo.at(-1)!.label, 'Move clip')
  assert.equal(store.getState().undoLabel, 'Move clip')
})

test('H9 load closes History panel open flag (document replace / lockWorkspace path)', () => {
  fresh()
  setHistoryOpen(true)
  assert.equal(isHistoryOpen(), true)
  store.load(store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 }), null)
  assert.equal(isHistoryOpen(), false)
  assert.deepEqual(store.getHistory().undo, [])
})

test('H10 setHistoryOpen(false) is idempotent (App lock / decoy call the same API)', () => {
  setHistoryOpen(true)
  assert.equal(isHistoryOpen(), true)
  setHistoryOpen(false)
  assert.equal(isHistoryOpen(), false)
  setHistoryOpen(false)
  assert.equal(isHistoryOpen(), false)
})
