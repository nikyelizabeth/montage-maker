import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { applyUi, COMMANDS, emptyUi, MAX_MUSIC_CLIPS, MAX_MUSIC_NOTES, parseMusicSelection, parseUiIntent } from '../src/shared/uiSync'

test('a view may set only the selection, the scenes and the panel, and only well formed values', () => {
  assert.deepEqual(parseUiIntent({ kind: 'set', key: 'selection', value: { keys: ['a/b/c'], anchor: null } }), { kind: 'set', key: 'selection', value: { keys: ['a/b/c'], anchor: null } })
  assert.equal(parseUiIntent({ kind: 'set', key: 'scenes', value: ['s1'] })?.kind, 'set')
  assert.equal(parseUiIntent({ kind: 'set', key: 'panel', value: 2 })?.kind, 'set')
  const bads: unknown[] = [
    { kind: 'set', key: 'clock', value: {} },
    { kind: 'set', key: 'jobs', value: [] },
    { kind: 'set', key: 'presets', value: {} },
    { kind: 'set', key: 'panel', value: -1 },
    { kind: 'set', key: 'panel', value: 1.5 },
    { kind: 'set', key: 'scenes', value: [1] },
    { kind: 'set', key: 'selection', value: { keys: 'x', anchor: null } },
    { kind: 'set', key: 'selection', value: { keys: [], anchor: 5 } },
    { kind: 'set', key: '__proto__', value: {} },
    null,
    'x',
    { kind: 'nonsense' }
  ]
  for (const bad of bads) assert.equal(parseUiIntent(bad), null, JSON.stringify(bad))
  assert.equal(parseUiIntent({ kind: 'set', key: 'selection', value: { keys: new Array(20_001).fill('k'), anchor: null } }), null, 'size cap')
})

test('commands are a closed list with validated arguments', () => {
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'eval', args: 'x' }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'constructor' }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'toString' }), null)
  assert.deepEqual(parseUiIntent({ kind: 'cmd', name: 'seek', args: 12.5 }), { kind: 'cmd', name: 'seek', args: 12.5 })
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'seek', args: 'x' }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'seek', args: -1 }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'seek', args: NaN }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'step', args: 5000 }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'import', args: { paths: [1] } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'import', args: { paths: ['C:\\x'.padEnd(5000, 'a')] } }), null, 'path length cap')
  const imp = parseUiIntent({ kind: 'cmd', name: 'import', args: { paths: ['C:\\a.jpg'], recursive: false } }) as { args: unknown } | null
  assert.deepEqual(imp?.args, { paths: ['C:\\a.jpg'], recursive: false, music: false })
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'addToPanel', args: { panel: -2 } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'fromLibrary', args: 'x' }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'presets', args: { kind: 'secrets', list: [] } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'presets', args: { kind: 'text', list: new Array(501).fill({}) } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'meters', args: { on: 'yes', ids: [] } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'monitor', args: { db: 'loud', mute: false } }), null)
  assert.equal(parseUiIntent({ kind: 'cmd', name: 'performance', args: [] }), null)
  // nothing that changes keys, protection or the Library is a command
  for (const name of Object.keys(COMMANDS)) assert.ok(!/lock|key|password|protect|delete|security/i.test(name), name)
})

test('a view applies the editor’s patches; the full state is every key', () => {
  const a = emptyUi()
  const b = applyUi(a, { kind: 'state', patch: { panel: 3, scenes: ['x'] } })
  assert.equal(b.panel, 3)
  assert.deepEqual(b.scenes, ['x'])
  assert.equal(a.panel, 0, 'the old state is not changed')
  assert.deepEqual(Object.keys(emptyUi()).sort(), ['clock', 'inspector', 'jobs', 'kind', 'loudness', 'monitor', 'musicSelection', 'panel', 'performance', 'presets', 'scan', 'scenes', 'selection', 'timelineView'])
})

test('DAW-CARRY-5b: musicSelection is view-writable with ids only, capped, and malformed values are refused', () => {
  const ok = (value: unknown): unknown => (parseUiIntent({ kind: 'set', key: 'musicSelection', value }) as { value?: unknown } | null)?.value
  assert.deepEqual(ok({ clips: ['c1', 'c2'], track: null }), { clips: ['c1', 'c2'], track: null })
  assert.deepEqual(ok({ clips: [], track: 't1' }), { clips: [], track: 't1' })
  assert.deepEqual(ok({ clips: [], track: null, midi: { clipId: 'm1', noteIds: ['n1', 'n2'] } }), { clips: [], track: null, midi: { clipId: 'm1', noteIds: ['n1', 'n2'] } })
  // Unknown fields (names, paths, note data) are dropped, never forwarded.
  assert.deepEqual(ok({ clips: ['c1'], track: null, path: 'C:\\x.wav', midi: { clipId: 'm', noteIds: [], notes: [{ pitch: 60 }] } }), { clips: ['c1'], track: null, midi: { clipId: 'm', noteIds: [] } })
  assert.equal(parseMusicSelection(emptyUi().musicSelection)?.clips.length, 0)
  const bads: unknown[] = [
    null, 'x', [], {},
    { clips: 'c1', track: null },
    { clips: [1], track: null },
    { clips: [''], track: null },
    { clips: [], track: 5 },
    { clips: [], track: '' },
    { clips: [], track: 'x'.repeat(201) },
    { clips: [], track: null, midi: null },
    { clips: [], track: null, midi: { clipId: '', noteIds: [] } },
    { clips: [], track: null, midi: { clipId: 'm', noteIds: [7] } },
    { clips: new Array(MAX_MUSIC_CLIPS + 1).fill('c'), track: null },
    { clips: [], track: null, midi: { clipId: 'm', noteIds: new Array(MAX_MUSIC_NOTES + 1).fill('n') } }
  ]
  for (const bad of bads) assert.equal(parseUiIntent({ kind: 'set', key: 'musicSelection', value: bad }), null, JSON.stringify(bad)?.slice(0, 80))
  const editor = readSource('src/renderer/src/store/uiSync.ts')
  assert.match(editor, /subscribeMusicSelection\(\(\) => publish\(musicPatch\(\), except\)\)/, 'the editor publishes its music selection')
  assert.match(editor, /intent\.key === 'musicSelection'\) applyRemoteMusicSelection/, 'a view intent is applied without routing back')
  assert.match(readSource('src/renderer/src/store/viewUi.ts'), /setMusicSelectionRouter\(\(s\) => uiSet\('musicSelection', s\)\)/)
})

test('wiring: the editor parses and runs every intent itself; a view never publishes', () => {
  const editor = readSource('src/renderer/src/store/uiSync.ts')
  assert.match(editor, /parseUiIntent\(raw\)/, 'every intent is parsed before it runs')
  assert.match(editor, /exists\.has\(k\)/, 'a view cannot select clips that do not exist')
  const view = readSource('src/renderer/src/store/viewUi.ts')
  assert.ok(!/api\.ui\.publish|snapshotTo/.test(view), 'a view never publishes state')
  const relay = readSource('src/main/replicaRelay.ts')
  assert.match(relay, /guardedOn\('ui:publish'[\s\S]*?roleOf\(e\.sender\.id\) !== 'editor'\) return/)
  assert.match(relay, /guardedOn\('ui:intent'[\s\S]*?=== 'workspace'/)
})
