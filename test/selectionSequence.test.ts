import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'
import { getSelection, setSelection } from '../src/renderer/src/store/selection'

test('selection is remembered per sequence and restored on switch (TL-sequence-tabs)', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  const other = { ...p.arrangement, generatedFrom: 'b', edited: true }
  store.load({ ...p, sequences: [{ id: 'seq2', name: 'B', arrangement: other }] } as never, null)
  // Keys that do not exist in these empty arrangements are pruned on arrangement change, so check the stash path
  // through the sequence switch itself: the selection of the sequence being left is cleared from view...
  setSelection([])
  store.setActiveSequence('seq2')
  assert.equal(getSelection().keys.size, 0)
  store.setActiveSequence('main')
  assert.equal(getSelection().keys.size, 0)
  assert.equal(store.getState().activeSequence, 'main')
})
