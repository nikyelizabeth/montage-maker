import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_AUTO_LOCK } from '../src/shared/library'
import { DEFAULT_CONVERT } from '../src/shared/convert'
import { DEFAULT_PERFORMANCE } from '../src/shared/perf'
import { DEFAULT_RENDER_SETTINGS, DEFAULT_UI, type AppSettings } from '../src/shared/types'
import {
  applyDraft,
  cleanDraft,
  draftFrom,
  folderNotes,
  folderProblem,
  initialSetup,
  libraryPlan,
  normalizeSetup,
  setupChanges,
  MAKE_CHOICES,
  setupOverview,
  startupPrompt,
  type FolderCheck,
  type SetupLibraryState
} from '../src/shared/setup'

test('the setup tile for the combined studio is labelled Music Video and keeps the combined id', () => {
  const tile = MAKE_CHOICES.find((c) => c.id === 'combined')
  assert.equal(tile?.label, 'Music Video')
  assert.deepEqual(MAKE_CHOICES.map((c) => c.id), ['video', 'music', 'combined'])
})

const settings = (): AppSettings => ({
  outputDir: 'D:\\Videos\\Montage Maker',
  ui: { ...DEFAULT_UI },
  render: { ...DEFAULT_RENDER_SETTINGS },
  taskConcurrency: 2,
  convertPresets: [],
  convert: { ...DEFAULT_CONVERT },
  performance: { ...DEFAULT_PERFORMANCE },
  layoutPresets: [{ id: 'l', name: 'kept' } as never]
})

test('a draft made from the settings applies back without changing them', () => {
  const s = settings()
  const d = draftFrom(s, DEFAULT_AUTO_LOCK)
  const out = applyDraft(s, d)
  assert.equal(out.outputDir, s.outputDir)
  assert.deepEqual(out.render, { ...s.render, format: 'mp4-h264' })
  assert.equal(out.ui.startMode, s.ui.startMode)
  assert.equal(out.folders, undefined)
  assert.deepEqual(out.layoutPresets, s.layoutPresets)
  assert.deepEqual(setupChanges(d, d), [])
})

test('the window-opening choice is applied to ui.window.startup, kept beside other window prefs, and listed in the summary', () => {
  const s = settings()
  s.ui = { ...s.ui, window: { startup: 'last', autoPlace: true } }
  const d = draftFrom(s, DEFAULT_AUTO_LOCK)
  assert.equal(d.startup, 'last')
  const chosen = { ...d, startup: 'maximized' as const }
  const out = applyDraft(s, chosen)
  assert.deepEqual(out.ui.window, { startup: 'maximized', autoPlace: true })
  assert.deepEqual(setupChanges(d, chosen), ['Window opens: Always maximized'])
  assert.equal(cleanDraft({ startup: 'bogus' }, d).startup, 'last')
  assert.ok(setupOverview(chosen).some(([k, v]) => k === 'Window opens' && v === 'Always maximized'))
})

test('applying a draft changes defaults only, never the Library folder', () => {
  const s = { ...settings(), libraryDir: 'E:\\Lib' }
  const d = { ...draftFrom(s, DEFAULT_AUTO_LOCK), outputDir: 'F:\\Out', convertDir: 'F:\\Conv', favorites: ['G:\\Photos'], fps: 60, collision: 'replace' as const, zoom: 1.25 }
  const out = applyDraft(s, d)
  assert.equal(out.libraryDir, 'E:\\Lib')
  assert.equal(out.outputDir, 'F:\\Out')
  assert.deepEqual(out.folders, { convert: 'F:\\Conv', favorites: ['G:\\Photos'] })
  assert.equal(out.render.fps, 60)
  assert.equal(out.exportCollision, 'replace')
  assert.equal(out.ui.zoom, 1.25)
  // Clearing the folders again sets the key, so merging over newer settings clears them too.
  const back = applyDraft(out, { ...d, convertDir: null, favorites: [] })
  assert.ok('folders' in back)
  assert.equal(back.folders, undefined)
})

test('the saved draft keeps only known choices (nothing typed into a password field)', () => {
  const base = draftFrom(settings(), DEFAULT_AUTO_LOCK)
  const raw = { ...base, password: 'secret-1', sharedPassword: 'x', fps: 59, zoom: 7, library: 'everything', favorites: ['A', 'A', '', 3] }
  const d = cleanDraft(raw, base) as unknown as Record<string, unknown>
  assert.equal(d['password'], undefined)
  assert.equal(d['sharedPassword'], undefined)
  assert.equal(d['fps'], base.fps)
  assert.equal(d['zoom'], base.zoom)
  assert.equal(d['library'], 'keep')
  assert.deepEqual(d['favorites'], ['A'])
  const state = normalizeSetup({ kind: 'new', status: 'started', step: 3, draft: raw, token: 'abc' }, base) as unknown as Record<string, unknown>
  assert.equal(state['token'], undefined)
  assert.equal(JSON.stringify(state).includes('secret-1'), false)
})

test('new installs get the setup, existing ones the introduction, and neither once finished or skipped', () => {
  assert.equal(startupPrompt(initialSetup('new')), 'setup')
  assert.equal(startupPrompt({ ...initialSetup('new'), status: 'started', step: 2 }), null)
  assert.equal(startupPrompt(normalizeSetup(undefined, null)), 'intro')
  assert.equal(startupPrompt({ ...initialSetup('existing'), status: 'started' }), null)
  assert.equal(startupPrompt({ ...initialSetup('new'), status: 'done' }), null)
  assert.equal(startupPrompt({ ...initialSetup('existing'), status: 'skipped' }), null)
  assert.equal(normalizeSetup({ kind: 'new', status: 'started', step: 99 }, null).step, 5)
})

const check = (patch: Partial<FolderCheck>): FolderCheck => ({ path: 'X:\\a', exists: true, writable: true, free: 100 * 2 ** 30, entries: 0, library: false, temporary: false, ...patch })

test('folders that can’t be written or are temporary are refused; others get notes', () => {
  assert.equal(folderProblem(check({})), null)
  assert.match(folderProblem(check({ writable: false }))!, /can't write/)
  assert.match(folderProblem(check({ temporary: true }))!, /temporary/)
  assert.match(folderProblem(check({ error: 'That is a file, not a folder.' }))!, /file/)
  assert.ok(folderNotes(check({ exists: false }), 'output').some((n) => /created/.test(n)))
  assert.ok(folderNotes(check({ entries: 4 }), 'output').some((n) => /never overwritten/.test(n)))
  assert.ok(folderNotes(check({ free: 2 ** 30 }), 'projects').some((n) => /GB free/.test(n)))
  assert.ok(folderNotes(check({ library: true }), 'output').some((n) => /Library/.test(n)))
})

const lib = (patch: Partial<SetupLibraryState>): SetupLibraryState => ({ exists: true, items: 0, mode: 'plain', shared: 'none', lockedAreas: false, ...patch })

test('setup creates and encrypts only an empty Library; one with items is left to the Library tab', () => {
  assert.deepEqual(libraryPlan('keep', lib({ exists: false })), { create: false, setPassword: false, encryptAll: false, note: null })
  assert.equal(libraryPlan('plain', lib({ exists: false })).create, true)
  const mixed = libraryPlan('mixed', lib({ exists: false }))
  assert.equal(mixed.create && mixed.setPassword && !mixed.encryptAll, true)
  assert.equal(libraryPlan('encrypted', lib({ exists: false })).encryptAll, true)
  const full = libraryPlan('encrypted', lib({ items: 12, shared: 'unlocked', mode: 'mixed' }))
  assert.equal(full.encryptAll, false)
  assert.match(full.note!, /12 items/)
  const locked = libraryPlan('encrypted', lib({ shared: 'locked', lockedAreas: true }))
  assert.equal(locked.encryptAll || locked.setPassword, false)
  assert.match(locked.note!, /locked/)
  assert.equal(libraryPlan('encrypted', lib({ mode: 'encrypted', shared: 'unlocked' })).encryptAll, false)
})

test('the summary lists every choice, including ones left at their defaults', () => {
  const d = draftFrom(settings(), DEFAULT_AUTO_LOCK)
  const rows = new Map(setupOverview(d))
  assert.equal(rows.get('Exports'), 'D:\\Videos\\Montage Maker')
  assert.equal(rows.get('Conversions'), 'D:\\Videos\\Montage Maker\\Converted')
  assert.equal(rows.get('Split / Trim'), 'D:\\Videos\\Montage Maker\\Split')
  assert.equal(rows.get('Projects'), 'Documents')
  assert.match(rows.get('Library') ?? '', /As it is now/)
  for (const k of ['Library preparation', 'Export defaults', 'Performance', 'New projects']) assert.ok(rows.get(k), k)
  const changed = new Map(setupOverview({ ...d, splitDir: 'E:\\Pieces', library: 'encrypted', protectNewProjects: true, favorites: ['F:\\Phone'] }))
  assert.equal(changed.get('Split / Trim'), 'E:\\Pieces')
  assert.equal(changed.get('Library'), 'Everything encrypted')
  assert.equal(changed.get('New projects'), 'Offer a password')
  assert.match(changed.get('Favourite source folders') ?? '', /^1 \(nothing in them is imported\)/)
})
