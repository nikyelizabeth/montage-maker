import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'
import { forgetSequenceView, getTimelineView, patchTimelineView, peekSequenceView, switchSequenceView } from '../src/renderer/src/store/timelineView'

test('zoom, scroll and playhead are remembered per sequence (TL-sequence-tabs-b)', () => {
  forgetSequenceView()
  patchTimelineView({ zoom: 40, scrollX: 300 })
  // Leaving main at 12.5 s: seq2 was never shown, so it starts from the defaults and has no playhead to restore.
  assert.equal(switchSequenceView('main', 'seq2', 12.5), null)
  assert.equal(getTimelineView().zoom, null)
  assert.equal(getTimelineView().scrollX, 0)
  patchTimelineView({ zoom: 80, scrollX: 900 })
  // Back to main: its zoom, scroll and playhead return; seq2's are kept.
  assert.equal(switchSequenceView('seq2', 'main', 3), 12.5)
  assert.equal(getTimelineView().zoom, 40)
  assert.equal(getTimelineView().scrollX, 300)
  assert.deepEqual(peekSequenceView('seq2'), { zoom: 80, scrollX: 900, playhead: 3 })
  forgetSequenceView('seq2')
  assert.equal(peekSequenceView('seq2'), undefined)
  forgetSequenceView()
})

test('removing a sequence drops its remembered view; opening another project clears all', () => {
  forgetSequenceView()
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  const other = { ...p.arrangement, generatedFrom: 'b', edited: true }
  store.load({ ...p, sequences: [{ id: 'seq2', name: 'B', arrangement: other }] } as never, null)
  store.setActiveSequence('seq2')
  store.setActiveSequence('main')
  assert.ok(peekSequenceView('seq2'), 'seq2 view stashed on leaving it')
  store.load({ ...p, sequences: [] } as never, null)
  assert.equal(peekSequenceView('seq2'), undefined)
})
