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

test('video panels keep the D3 behaviour (no music scope forced)', () => {
  for (const p of ['timeline', 'properties', 'library', 'mixer', 'jobs']) {
    assert.deepEqual(checkViewIntent(p, edit([['arrangement', 'scenes', 0, 'start']])), { ok: true }, p)
    assert.deepEqual(checkViewIntent(p, ops), { ok: true }, p)
  }
})

test('main names the sending panel from its own registry and the editor enforces it', () => {
  const relay = readSource('src/main/replicaRelay.ts')
  assert.match(relay, /broadcast\('replica:intent', \{ from: e\.sender\.id, panel: panelOfSender\(e\.sender\.id\), intent \}\)/)
  const editor = readSource('src/renderer/src/store/intents.ts')
  assert.match(editor, /checkViewIntent\(panel, parsed\)/)
  assert.match(readSource('src/renderer/src/App.tsx'), /applyIntent\(intent, rep\.rev, panel \?\? null\)/)
})
