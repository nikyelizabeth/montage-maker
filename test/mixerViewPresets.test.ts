import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_MIXER_VIEW, FADER_HEIGHT_MAX, type MixerView } from '../src/shared/mixerView'
import {
  MAX_MIXER_VIEWS, cleanViewName, deleteView, recallView, renameView, sanitizeSavedViews, saveView, viewMatches, viewToggles, type SavedMixerView
} from '../src/shared/mixerViewPresets'

const tracking: MixerView = { wide: false, hidden: ['fx1'], collapsed: ['drums'], faderHeight: 150, folded: ['vox'] }
const cur = (view: MixerView, meterMode: 'peakRms' | 'k14' = 'peakRms', loudness = true) => ({ view, meterMode, loudness })

test('save then recall gives the same view; saving the same name replaces in place', () => {
  const a = saveView([], '  Tracking  ', cur(tracking, 'k14', false), 'v1')
  assert.ok(a.ok)
  assert.equal(a.saved.name, 'Tracking')
  assert.deepEqual(recallView(a.saved, ['fx1', 'drums', 'vox', 'bass']), tracking)
  assert.equal(a.saved.meterMode, 'k14')
  assert.equal(a.saved.loudness, false)
  const b = saveView(a.views, 'Mix', cur(DEFAULT_MIXER_VIEW), 'v2')
  assert.ok(b.ok)
  const c = saveView(b.views, 'TRACKING', cur(DEFAULT_MIXER_VIEW), 'v3')
  assert.ok(c.ok)
  assert.equal(c.replaced, true)
  assert.deepEqual(c.views.map((v) => [v.id, v.name]), [['v1', 'TRACKING'], ['v2', 'Mix']])
})

test('recall drops strip ids the open project does not have; matching follows the pruned view', () => {
  const s = saveView([], 'Tracking', cur(tracking), 'v1')
  assert.ok(s.ok)
  const v = recallView(s.saved, ['vox'])
  assert.deepEqual([v.hidden, v.collapsed, v.folded], [[], [], ['vox']])
  assert.equal(viewMatches(s.saved, cur(v), ['vox']), true)
  assert.equal(viewMatches(s.saved, cur(v, 'k14'), ['vox']), false)
  assert.equal(viewMatches(s.saved, cur({ ...v, wide: true }), ['vox']), false)
})

test('a protected project saves the layout only, never its strip ids', () => {
  const s = saveView([], 'Private', cur(tracking, 'k14'), 'v1', true)
  assert.ok(s.ok)
  assert.deepEqual(s.saved.view, { wide: false, hidden: [], collapsed: [], faderHeight: 150, folded: [] })
  assert.equal(s.saved.meterMode, 'k14')
  assert.equal(JSON.stringify(s.views).includes('fx1'), false)
})

test('viewToggles turns one view into another', () => {
  const t = viewToggles({ ...DEFAULT_MIXER_VIEW, hidden: ['a', 'b'] }, { ...DEFAULT_MIXER_VIEW, hidden: ['b', 'c'], folded: ['x'] })
  assert.deepEqual(t, { hidden: ['a', 'c'], collapsed: [], folded: ['x'] })
})

test('limits, names, rename and delete', () => {
  assert.equal(cleanViewName('   '), null)
  assert.equal(cleanViewName('a\nb\tc'), 'a b c')
  assert.equal(cleanViewName('x'.repeat(80))?.length, 40)
  assert.deepEqual(saveView([], ' ', cur(tracking), 'v1'), { ok: false, error: 'Type a name for the view.' })
  let list: SavedMixerView[] = []
  for (let i = 0; i < MAX_MIXER_VIEWS; i++) {
    const r = saveView(list, `V${i}`, cur(tracking), `id${i}`)
    assert.ok(r.ok)
    list = r.views
  }
  const full = saveView(list, 'One more', cur(tracking), 'idx')
  assert.equal(full.ok, false)
  assert.ok(saveView(list, 'v0', cur(DEFAULT_MIXER_VIEW), 'idx').ok, 'replacing still works when full')
  assert.deepEqual(renameView(list, 'id0', 'V1'), { ok: false, error: 'A view named "V1" already exists.' })
  const rn = renameView(list, 'id0', 'Edit')
  assert.ok(rn.ok)
  assert.equal(rn.views[0]!.name, 'Edit')
  assert.equal(deleteView(rn.views, 'id0').length, MAX_MIXER_VIEWS - 1)
})

test('stored list is sanitised: junk dropped, duplicates keep the first, values clamped', () => {
  const out = sanitizeSavedViews([
    { id: 'a', name: 'One', view: { wide: false, hidden: ['x', 'x', 3], faderHeight: 9999 }, meterMode: 'nope' },
    { id: 'b', name: 'one', view: {} },
    { id: 'a', name: 'Two', view: {} },
    { id: 'bad id!', name: 'Three', view: {} },
    { id: 'c', name: '', view: {} },
    null,
    'x',
    { id: 'd', name: 'Four', view: { faderHeight: 'tall' }, loudness: false }
  ])
  assert.deepEqual(out.map((v) => v.id), ['a', 'd'])
  assert.deepEqual(out[0]!.view, { wide: false, hidden: ['x'], collapsed: [], faderHeight: FADER_HEIGHT_MAX, folded: [] })
  assert.equal(out[0]!.meterMode, 'peakRms')
  assert.equal(out[0]!.loudness, true)
  assert.equal(out[1]!.view.faderHeight, DEFAULT_MIXER_VIEW.faderHeight)
  assert.equal(out[1]!.loudness, false)
  assert.deepEqual(sanitizeSavedViews({}), [])
})
