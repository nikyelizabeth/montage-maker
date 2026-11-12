// DAW-E5a: protocol 16 plugin editor messages (src/shared/plugins/pluginEditorProtocol.ts): strict request and event checks.
import assert from 'node:assert/strict'
import test from 'node:test'
import { requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { validatePluginEditorEvent, validatePluginEditorRequest } from '../src/shared/plugins/pluginEditorProtocol'

const base = { type: 'pluginEditor', track: 'a', slot: 0, epoch: 3 }

test('protocol 16: pluginEditor needs 16 and is strictly validated', () => {
  assert.equal(requiredVersion('pluginEditor'), 16)
  assert.equal(validatePluginEditorRequest({ ...base, op: 'show', x: -50, y: 10, w: 0, h: 0, title: 'Gain - Bass', activate: true }), null)
  assert.equal(validatePluginEditorRequest({ ...base, op: 'move', x: 0, y: 0, w: 640, h: 480 }), null)
  assert.equal(validatePluginEditorRequest({ ...base, op: 'hide' }), null)
  assert.equal(validatePluginEditorRequest({ ...base, track: '@master', op: 'close' }), null)
  const refused: [Record<string, unknown>, RegExp][] = [
    [{ ...base, op: 'show', title: 'x' }, /bounds required/],
    [{ ...base, op: 'close', x: 1, y: 1, w: 1, h: 1 }, /no bounds/],
    [{ ...base, op: 'move', x: 0, y: 0, w: 16385, h: 1 }, /out of range/],
    [{ ...base, op: 'move', x: 0.5, y: 0, w: 1, h: 1 }, /out of range/],
    [{ ...base, op: 'hide', title: 'x' }, /only with show/],
    [{ ...base, op: 'show', x: 0, y: 0, w: 0, h: 0, title: 'x'.repeat(121) }, /too long/],
    [{ ...base, op: 'show', x: 0, y: 0, w: 0, h: 0, title: 'x', activate: 1 }, /activate/],
    [{ ...base, op: 'open' }, /bad editor op/],
    [{ ...base, op: 'hide', epoch: 0 }, /epoch/],
    [{ ...base, op: 'hide', track: '@master', slot: -1 }, /master has no instrument/],
  ]
  for (const [m, why] of refused) {
    const r = validatePluginEditorRequest(m)
    assert.ok(r && why.test(r.error), `${JSON.stringify(m)} -> ${JSON.stringify(r)}`)
  }
  // unknown fields are refused by the shared request check
  const extra = validateRequest({ id: 1, ...base, op: 'hide', hwnd: 1 })
  assert.equal(extra.ok, false)
})

test('pluginEditor event: kinds, states, reasons and rect checked; unknown fields refused', () => {
  const b = { track: 'a', slot: 0, epoch: 3 }
  assert.ok(validatePluginEditorEvent({ ...b, kind: 'bounds', state: 'shown', x: 1, y: 2, w: 300, h: 200, resizable: true }).ok)
  assert.ok(validatePluginEditorEvent({ ...b, kind: 'closed', state: 'closed', reason: 'host-ended' }).ok)
  assert.ok(validatePluginEditorEvent({ ...b, kind: 'unavailable', state: 'unavailable', reason: 'no-editor' }).ok)
  for (const bad of [
    { ...b, kind: 'bounds', state: 'closed', x: 1, y: 2, w: 3, h: 4, resizable: false },
    { ...b, kind: 'bounds', state: 'shown', x: 1, y: 2, w: 3, h: 4 },
    { ...b, kind: 'bounds', state: 'shown', x: 1e9, y: 2, w: 3, h: 4, resizable: false },
    { ...b, kind: 'closed', state: 'closed', reason: 'no-editor' },
    { ...b, kind: 'closed', state: 'closed', reason: 'user', x: 1 },
    { ...b, kind: 'unavailable', state: 'unavailable', reason: 'C:\\plugins\\x.vst3' },
    { ...b, kind: 'moved', state: 'shown' },
    { ...b, kind: 'closed', state: 'closed', reason: 'user', hwnd: 5 },
  ]) assert.equal(validatePluginEditorEvent(bad).ok, false, JSON.stringify(bad))
})
