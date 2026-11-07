import test from 'node:test'
import assert from 'node:assert/strict'
import { PANELS, VIEW_READY } from '../src/shared/workspace'
import { allPanels, layoutKey, panelById, panelsForStudio, panelsInDock, registerPanel } from '../src/shared/panelRegistry'

test('every workspace panel is described, with pop-out matching VIEW_READY', () => {
  for (const id of PANELS) {
    const d = panelById(id)
    assert.ok(d, id)
    assert.equal(d.popOut, VIEW_READY.includes(id), id)
    assert.ok(d.minSize.width > 0 && d.minSize.height > 0)
  }
})

test('studios and docks select panels', () => {
  assert.ok(panelsForStudio('video').some((p) => p.id === 'timeline'))
  assert.ok(!panelsForStudio('video').some((p) => p.id === 'arrangement'))
  assert.ok(panelsForStudio('music').some((p) => p.id === 'arrangement'))
  assert.deepEqual(panelsInDock('video', 'right').map((p) => p.id), ['properties'])
})

test('registerPanel adds a panel and rejects bad descriptors', () => {
  const n = allPanels().length
  assert.equal(registerPanel({ id: 'x', title: '', dock: 'left', minSize: { width: 1, height: 1 }, popOut: false, sections: [], studios: [] }), false)
  assert.equal(registerPanel({ id: 'lights', title: 'Lights', dock: 'right', minSize: { width: 200, height: 100 }, popOut: true, sections: [], studios: ['lighting'] }), true)
  assert.equal(allPanels().length, n + 1)
  assert.equal(panelsForStudio('lighting')[0].id, 'lights')
})

test('layout keys are per studio and profile', () => {
  assert.equal(layoutKey('video'), 'video/default')
  assert.notEqual(layoutKey('video', 'a'), layoutKey('music', 'a'))
})
