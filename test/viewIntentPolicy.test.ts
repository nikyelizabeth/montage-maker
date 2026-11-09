import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseIntent, type Intent } from '../src/shared/intents'
import { checkViewIntent, isMusicPanel } from '../src/shared/viewIntentPolicy'
import { readSource } from './helpers/source'

const edit = (paths: Array<Array<string | number>>): Intent =>
  parseIntent({ kind: 'edit', id: 1, baseRev: 3, label: 'Edit', patches: paths.map((path) => ({ op: 'replace', path, value: 1 })) })!
const undo: Intent = { kind: 'undo', id: 2, baseRev: 3 }
const ops = { kind: 'ops', id: 3, baseRev: 3, batch: { v: 1, ops: [] } } as unknown as Intent

test('music panels may only write Project.music, as a music-scoped step', () => {
  for (const p of ['arrangement', 'musicMixer', 'pianoRoll', 'transport']) {
    assert.ok(isMusicPanel(p), p)
    assert.deepEqual(checkViewIntent(p, edit([['music', 'tracks', 0, 'gainDb']])), { ok: true, scope: 'music' }, p)
    assert.deepEqual(checkViewIntent(p, edit([['music', 'tempo'], ['arrangement', 'scenes', 0, 'start']])), { ok: false }, p)
    assert.deepEqual(checkViewIntent(p, edit([['render', 'resolution']])), { ok: false }, p)
    assert.deepEqual(checkViewIntent(p, edit([['media', 0]])), { ok: false }, p)
    assert.deepEqual(checkViewIntent(p, undo), { ok: true }, p)
    assert.deepEqual(checkViewIntent(p, { kind: 'redo', id: 4, baseRev: 3 }), { ok: true }, p)
    assert.deepEqual(checkViewIntent(p, ops), { ok: false }, p)
  }
})

test('Browser windows and windows main does not know change nothing', () => {
  for (const p of ['browser', null, 'nope', '__proto__', '']) {
    assert.deepEqual(checkViewIntent(p, edit([['music', 'tempo']])), { ok: false }, String(p))
    assert.deepEqual(checkViewIntent(p, undo), { ok: false }, String(p))
  }
})

test('DAW-CARRY-5c: each video panel may write only the project roots its components edit (no music scope)', () => {
  const allowed: Record<string, string[]> = {
    timeline: ['arrangement', 'media', 'audio', 'render', 'panels', 'layerMedia'],
    properties: ['arrangement', 'media', 'audio', 'render', 'panels', 'layerMedia', 'fonts', 'notes'],
    library: ['media', 'audio', 'arrangement'],
    mixer: ['render', 'panels', 'audio', 'arrangement']
  }
  const all = ['version', 'media', 'audio', 'render', 'panels', 'seed', 'arrangement', 'layerMedia', 'requires', 'writerVersion', 'kinds', 'music', 'fonts', 'notes', '__nope']
  for (const [p, roots] of Object.entries(allowed)) {
    for (const r of all) assert.deepEqual(checkViewIntent(p, edit([[r, 0]])), roots.includes(r) ? { ok: true } : { ok: false }, `${p} ${r}`)
    // One refused patch refuses the whole intent.
    assert.deepEqual(checkViewIntent(p, edit([[roots[0], 0], ['seed']])), { ok: false }, p)
    assert.deepEqual(checkViewIntent(p, undo), { ok: true }, p)
    assert.deepEqual(checkViewIntent(p, { kind: 'redo', id: 4, baseRev: 3 }), { ok: true }, p)
  }
  // Operation batches only from the Timeline (the D3 path; the editor re-plans them as source 'view').
  assert.deepEqual(checkViewIntent('timeline', ops), { ok: true })
  for (const p of ['properties', 'library', 'mixer']) assert.deepEqual(checkViewIntent(p, ops), { ok: false }, p)
  // Jobs and Preview change nothing, not even undo.
  for (const p of ['jobs', 'preview']) {
    for (const r of all) assert.deepEqual(checkViewIntent(p, edit([[r]])), { ok: false }, `${p} ${r}`)
    assert.deepEqual(checkViewIntent(p, undo), { ok: false }, p)
    assert.deepEqual(checkViewIntent(p, ops), { ok: false }, p)
  }
})

test('DAW-CARRY-5c: the allowlist covers the roots the pop-out code actually writes', () => {
  // Inventory pins (planning/reports/DAW-CARRY-5c.md CP1): if one of these writers moves out of its panel, update both.
  assert.match(readSource('src/renderer/src/store/notesEdits.ts'), /notes/)
  assert.match(readSource('src/renderer/src/store/texts.ts'), /fonts/)
  assert.match(readSource('src/renderer/src/store/layers.ts'), /layerMedia/)
  assert.doesNotMatch(readSource('src/renderer/src/components/ViewPanels.tsx'), /musicEdits/)
})

test('main names the sending panel from its own registry and the editor enforces it', () => {
  const relay = readSource('src/main/replicaRelay.ts')
  assert.match(relay, /broadcast\('replica:intent', \{ from: e\.sender\.id, panel: panelOfSender\(e\.sender\.id\), intent \}\)/)
  const editor = readSource('src/renderer/src/store/intents.ts')
  assert.match(editor, /checkViewIntent\(panel, parsed\)/)
  assert.match(readSource('src/renderer/src/App.tsx'), /applyIntent\(intent, rep\.rev, panel \?\? null\)/)
})
