import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addPreset,
  applyLayout,
  builtinPresets,
  captureWindows,
  cleanPresetName,
  deletePreset,
  findPreset,
  layoutOf,
  MAX_CUSTOM_PRESETS,
  parsePresets,
  renamePreset,
  resolvePreset,
  uniqueName,
  BUILTIN_PRESETS,
  type DisplayArea,
  type WorkspacePreset
} from '../src/shared/workspacePreset'
import { DEFAULT_MODE_LAYOUT } from '../src/shared/types'
import { parseWindowState, serializeWindowState } from '../src/shared/windowState'
import { readSource } from './helpers/source'

const d1: DisplayArea = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, primary: true }
const d2: DisplayArea = { id: 2, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } }
const base = { mode: 'advanced' as const, layout: {}, windows: [] }

test('capture then resolve returns the same rectangle on the same displays', () => {
  const win = { key: 'timeline', bounds: { x: 100, y: 600, width: 960, height: 400 }, maximized: false }
  const w = captureWindows([win], [d1, d2], 1)
  assert.equal(w[0]!.rel.display, 'same')
  const r = resolvePreset({ id: 'x', name: 'x', ...base, windows: w }, [d1, d2], 1)
  assert.deepEqual(r.windows[0]!.bounds, win.bounds)
  assert.deepEqual(r.notes, [])
})

test('a window on another display resolves onto that display, scaled to its size', () => {
  const w = captureWindows([{ key: 'preview', bounds: { x: 1920, y: 0, width: 2560, height: 1400 }, maximized: true }], [d1, d2], 1)
  assert.equal(w[0]!.rel.display, 'other')
  const r = resolvePreset({ id: 'x', name: 'x', ...base, windows: w }, [d1, d2], 1)
  assert.deepEqual(r.windows[0]!.bounds, d2.workArea)
  assert.equal(r.windows[0]!.maximized, true)
})

test('a missing display falls back to automatic placement with a note', () => {
  const p = BUILTIN_PRESETS.find((x) => x.id === 'builtin-dual')!
  const r = resolvePreset(p, [d1], 1)
  assert.equal(r.windows[0]!.bounds, null)
  assert.equal(r.notes.length, 1)
})

test('the editor on the secondary display: primary and other swap sides', () => {
  const p: WorkspacePreset = { id: 'x', name: 'x', ...base, windows: [{ key: 'jobs', rel: { display: 'primary', x: 0, y: 0, w: 0.5, h: 0.5 } }] }
  const r = resolvePreset(p, [d1, d2], 2)
  assert.deepEqual(r.windows[0]!.bounds, { x: 0, y: 0, width: 960, height: 520 })
})

test('parsePresets cleans names, drops bad entries and caps the list', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ id: `id${i}`, name: `P${i}`, mode: 'advanced', layout: {}, windows: [] }))
  assert.equal(parsePresets(many).length, MAX_CUSTOM_PRESETS)
  const out = parsePresets([
    { id: 'a', name: '  Spaced \n name  ', mode: 'quick', layout: { sizes: { left: 99999, right: 'x' }, hidden: { left: true, bad: 1 } }, windows: [{ key: 'nope', rel: {} }, { key: 'timeline', rel: { display: 'same', x: 5, y: -1, w: 0.5, h: 9 } }] },
    { id: 'a', name: 'dup', mode: 'quick' },
    { id: 'builtin-editing', name: 'clash' },
    { id: 'b!', name: 'bad id' },
    { id: 'c', name: '   ' },
    null,
    'x'
  ])
  assert.equal(out.length, 1)
  assert.equal(out[0]!.name, 'Spaced name')
  assert.equal(out[0]!.layout.sizes!.left, 900)
  assert.equal(out[0]!.layout.sizes!.right, undefined)
  assert.deepEqual(out[0]!.layout.hidden, { left: true })
  assert.equal(out[0]!.windows.length, 1)
  assert.ok(out[0]!.windows[0]!.rel.x <= 0.5 && out[0]!.windows[0]!.rel.y === 0 && out[0]!.windows[0]!.rel.h === 1)
  assert.deepEqual(parsePresets('x'), [])
})

test('names: 40 characters, no control text, unique against built-ins and others', () => {
  assert.equal(cleanPresetName('a'.repeat(60)).length, 40)
  assert.equal(cleanPresetName(5), '')
  assert.equal(uniqueName('editing', []), 'editing 2')
  const list = parsePresets([{ id: 'a', name: 'Mine', mode: 'advanced' }])
  assert.equal(uniqueName('Mine', list), 'Mine 2')
  assert.equal(uniqueName('Mine', list, 'a'), 'Mine')
  assert.ok(uniqueName('x'.repeat(40), parsePresets([{ id: 'a', name: 'x'.repeat(40), mode: 'advanced' }])).length <= 40)
})

test('add, rename and delete respect the cap and keep ids', () => {
  let list: WorkspacePreset[] = []
  for (let i = 0; i < MAX_CUSTOM_PRESETS; i++) list = addPreset(list, base, `L${i}`, `id${i}`)!
  assert.equal(list.length, MAX_CUSTOM_PRESETS)
  assert.equal(addPreset(list, base, 'one more', 'zz'), null)
  assert.equal(addPreset([], base, '   ', 'zz'), null)
  assert.equal(renamePreset(list, 'id0', 'Renamed')![0]!.name, 'Renamed')
  assert.equal(renamePreset(list, 'nope', 'x'), null)
  assert.equal(deletePreset(list, 'id0').length, MAX_CUSTOM_PRESETS - 1)
})

test('built-ins: AI editing only when the assistant is allowed, found by id before custom ones', () => {
  assert.equal(BUILTIN_PRESETS.length, 12)
  assert.equal(builtinPresets(false).some((p) => p.name === 'AI editing'), false)
  assert.equal(builtinPresets(true).length, 9)
  for (const id of ['builtin-trim', 'builtin-effects-colour', 'builtin-review']) assert.ok(findPreset(id, [], false), id)
  assert.equal(findPreset('builtin-ai', [], false), undefined)
  assert.ok(findPreset('builtin-ai', [], true))
})

test('SH-2: Video Studio preset is offered; Music Studio and Music Video Production are registered but hidden until the flag is on', () => {
  const off = builtinPresets(true).map((p) => p.id)
  assert.ok(off.includes('builtin-video-studio'))
  assert.ok(!off.includes('builtin-music-studio') && !off.includes('builtin-combined-production'))
  assert.equal(findPreset('builtin-music-studio', [], true), undefined)
  const on = builtinPresets(true, { musicStudio: true }).map((p) => p.id)
  assert.ok(on.includes('builtin-music-studio') && on.includes('builtin-combined-production'))
  assert.ok(findPreset('builtin-combined-production', [], true, { musicStudio: true }))
  // the video preset is the current default layout
  const v = BUILTIN_PRESETS.find((p) => p.id === 'builtin-video-studio')!
  assert.deepEqual(v.layout, BUILTIN_PRESETS.find((p) => p.id === 'builtin-editing')!.layout)
  // built-in ids and names are reserved: a stored custom preset cannot take them
  assert.deepEqual(parsePresets([{ id: 'builtin-music-studio', name: 'x' }]), [])
  assert.notEqual(uniqueName('Music Studio', []), 'Music Studio')
})

test('DAW-CARRY-5b: music pop-outs in layouts: the two-monitor Music preset, custom layouts with the music windows, main finds music built-ins', () => {
  const dual = BUILTIN_PRESETS.find((p) => p.id === 'builtin-music-dual')!
  assert.equal(dual.requires, 'musicStudio')
  assert.equal(dual.studio, 'music')
  assert.deepEqual(dual.windows.map((w) => w.key), ['musicMixer'])
  assert.ok(!builtinPresets(true).some((p) => p.id === 'builtin-music-dual'), 'hidden while the flag is off')
  assert.ok(findPreset('builtin-music-dual', [], false, { musicStudio: true }))
  // On two displays the mixer fills the other one; on one display it is placed automatically with a note.
  const two = resolvePreset(dual, [d1, d2], 1)
  assert.deepEqual(two.windows[0], { key: 'musicMixer', bounds: d2.workArea, maximized: true })
  const one = resolvePreset(dual, [d1], 1)
  assert.equal(one.windows[0]!.bounds, null)
  assert.equal(one.notes.length, 1)
  // A custom layout with the mixer, piano roll and arrangement detached round-trips through capture, storage and resolve.
  const open = [
    { key: 'musicMixer', bounds: { x: 1920, y: 0, width: 1280, height: 700 }, maximized: false },
    { key: 'pianoRoll', bounds: { x: 100, y: 500, width: 1100, height: 500 }, maximized: false },
    { key: 'arrangement', bounds: { x: 2000, y: 700, width: 1200, height: 600 }, maximized: false }
  ]
  const captured = captureWindows(open, [d1, d2], 1)
  const stored = parsePresets([{ id: 'm1', name: 'Music on two', mode: 'advanced', layout: {}, windows: captured }])
  assert.deepEqual(stored[0]!.windows.map((w) => w.key), ['musicMixer', 'pianoRoll', 'arrangement'])
  const back = resolvePreset(stored[0]!, [d1, d2], 1)
  for (const [i, w] of open.entries()) assert.deepEqual(back.windows[i]!.bounds, w.bounds, w.key)
  // A layout naming a kind that is still disabled drops just that window.
  assert.deepEqual(parsePresets([{ id: 'm2', name: 'x', mode: 'advanced', windows: [{ key: 'drumEditor', rel: { display: 'same', x: 0, y: 0, w: 0.5, h: 0.5 } }, captured[0]] }])[0]!.windows.map((w) => w.key), ['musicMixer'])
})

test('DAW-CARRY-5b: main applies presets with the music flag (Music built-ins offered by the menu are found)', () => {
  const src = readSource('src/main/workspaceWindows.ts')
  assert.match(src, /findPreset\(id, customPresets\(\), assistantAllowed === true, \{ musicStudio: FLAGS\.musicStudio === true \}\)/)
})

test('layout capture and apply round trip; apply leaves unmentioned values alone', () => {
  const m = { ...DEFAULT_MODE_LAYOUT, left: 500, sections: { text: true } }
  assert.deepEqual(applyLayout(DEFAULT_MODE_LAYOUT, layoutOf(m)), m)
  const media = BUILTIN_PRESETS.find((p) => p.id === 'builtin-media')!
  const a = applyLayout({ ...DEFAULT_MODE_LAYOUT, sections: { text: true } }, media.layout)
  assert.equal(a.left, 640)
  assert.equal(a.right, DEFAULT_MODE_LAYOUT.right)
  assert.deepEqual(a.hidden, { left: false, right: true, bottom: true })
  assert.deepEqual(a.sections, { text: true })
})

test('R14 Music Video Production: production layout, mixer, dual-monitor preview; custom save/load round-trip', () => {
  const prod = BUILTIN_PRESETS.find((p) => p.id === 'builtin-combined-production')!
  assert.equal(prod.studio, 'combined')
  assert.equal(prod.requires, 'musicStudio')
  assert.equal(prod.mixer, true)
  assert.deepEqual(prod.layout.sizes, { left: 380, right: 340, bottom: 320 })
  assert.deepEqual(prod.layout.hidden, { left: false, right: false, bottom: false })
  assert.deepEqual(prod.layout.sections, { clips: true, lengths: true, sound: true, effects: false })
  assert.deepEqual(prod.windows.map((w) => w.key), ['preview'])
  assert.equal(prod.windows[0]!.rel.display, 'other')
  // Two displays: preview fills the other work area. One display: automatic placement + note.
  const two = resolvePreset(prod, [d1, d2], 1)
  assert.deepEqual(two.windows[0], { key: 'preview', bounds: d2.workArea, maximized: true })
  assert.deepEqual(two.notes, [])
  const one = resolvePreset(prod, [d1], 1)
  assert.equal(one.windows[0]!.bounds, null)
  assert.equal(one.notes.length, 1)
  // Applying the built-in layout over a base leaves unmentioned section keys alone.
  const applied = applyLayout({ ...DEFAULT_MODE_LAYOUT, sections: { text: true, clips: false } }, prod.layout)
  assert.equal(applied.left, 380)
  assert.equal(applied.bottom, 320)
  assert.deepEqual(applied.sections, { text: true, clips: true, lengths: true, sound: true, effects: false })
  // Custom save/load: a Music Video-like layout + mixer round-trips through parsePresets (storage shape).
  const open = [
    { key: 'preview', bounds: { x: 1920, y: 0, width: 2560, height: 1400 }, maximized: true },
    { key: 'musicMixer', bounds: { x: 100, y: 200, width: 900, height: 600 }, maximized: false }
  ]
  const captured = captureWindows(open, [d1, d2], 1)
  const saved = addPreset([], { mode: 'advanced', layout: layoutOf({ ...DEFAULT_MODE_LAYOUT, left: 380, right: 340, bottom: 320 }), windows: captured, mixer: true }, 'My Music Video', 'mv1')!
  const loaded = parsePresets(JSON.parse(JSON.stringify(saved)))
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0]!.name, 'My Music Video')
  assert.equal(loaded[0]!.mixer, true)
  assert.equal(loaded[0]!.layout.sizes!.left, 380)
  assert.deepEqual(loaded[0]!.windows.map((w) => w.key), ['preview', 'musicMixer'])
  const back = resolvePreset(loaded[0]!, [d1, d2], 1)
  assert.deepEqual(back.windows[0]!.bounds, d2.workArea)
  assert.equal(back.windows[0]!.maximized, true)
  assert.deepEqual(back.windows[1]!.bounds, open[1]!.bounds)
  // Built-in name stays reserved for uniqueName.
  assert.notEqual(uniqueName('Music Video Production', []), 'Music Video Production')
})

test('window-state keeps presets through a round trip and ignores garbage', () => {
  const presets = parsePresets([{ id: 'a', name: 'Mine', mode: 'advanced', windows: [{ key: 'mixer', rel: { display: 'same', x: 0, y: 0, w: 0.4, h: 0.4 } }] }])
  // Names are no longer written to window-state.json (they live in the protected `wspresets` store); an old file is still read.
  assert.equal(parseWindowState(serializeWindowState({ version: 1, firstRunDone: true, presets })).presets, undefined)
  const back = parseWindowState(serializeWindowState({ version: 1, firstRunDone: true, presets }, true))
  assert.deepEqual(back.presets, presets)
  assert.equal(parseWindowState(JSON.stringify({ version: 1, presets: 'junk' })).presets, undefined)
  // a stored preset holds no path-like or project text: only the fields of the type
  assert.deepEqual(Object.keys(back.presets![0]!).sort(), ['id', 'layout', 'mode', 'name', 'windows'])
})
