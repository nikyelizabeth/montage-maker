import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  INSPECTOR_PINNED,
  inspectorPanelKeyAction,
  inspectorRevealMode,
  inspectorSearchKind,
  inspectorStudioTitlePath,
  inspectorTabIds,
  inspectorTabLabel,
  inspectorTitleText,
  isInspectorOverview,
  resolveInspectorCategory,
  resolveInspectorPresentation,
  sectionIdsForCategory
} from '../src/renderer/src/components/inspectorShellComplexityHelpers'
import type { InspectorTabGroup } from '../src/shared/inspector'

test('resolveInspectorPresentation studio and music paths', () => {
  assert.deepEqual(
    resolveInspectorPresentation({ studio: 'video', preferred: 'montage', hasSelection: true, autoSelect: true, kind: 'clip' }),
    { mode: 'selection', viewKind: 'clip', selectionEmpty: false, montage: false }
  )
  assert.deepEqual(
    resolveInspectorPresentation({ studio: 'video', preferred: 'montage', hasSelection: true, autoSelect: false, kind: 'clip' }),
    { mode: 'montage', viewKind: 'none', selectionEmpty: false, montage: true }
  )
  assert.deepEqual(
    resolveInspectorPresentation({ studio: 'video', preferred: 'selection', hasSelection: false, autoSelect: false, kind: 'none' }),
    { mode: 'selection', viewKind: 'none', selectionEmpty: true, montage: false }
  )
  assert.deepEqual(
    resolveInspectorPresentation({ studio: undefined, preferred: 'selection', hasSelection: true, autoSelect: true, kind: 'clip' }),
    { mode: 'selection', viewKind: 'clip', selectionEmpty: false, montage: false }
  )
  assert.deepEqual(
    resolveInspectorPresentation({ studio: undefined, preferred: 'selection', hasSelection: false, autoSelect: false, kind: 'none' }),
    { mode: 'montage', viewKind: 'none', selectionEmpty: false, montage: true }
  )
})

test('inspectorTitleText montage selection and empty', () => {
  assert.equal(
    inspectorTitleText({ montage: true, hasSelection: false, kind: 'none', projectName: 'Demo', headName: 'x', selCount: 0 }),
    'Montage: Demo'
  )
  assert.equal(
    inspectorTitleText({ montage: false, hasSelection: true, kind: 'clip', projectName: 'Demo', headName: 'intro.mp4', selCount: 1 }),
    'Clip: intro.mp4'
  )
  assert.equal(
    inspectorTitleText({ montage: false, hasSelection: true, kind: 'clip', projectName: 'Demo', headName: 'intro.mp4', selCount: 3 }),
    '3 clips'
  )
  assert.equal(
    inspectorTitleText({ montage: false, hasSelection: false, kind: 'none', projectName: 'Demo', headName: '', selCount: 0 }),
    'Selection'
  )
})

test('inspectorSearchKind and overview', () => {
  assert.equal(inspectorSearchKind(true, 'Clip'), 'montage')
  assert.equal(inspectorSearchKind(false, 'Clip'), 'clip')
  assert.equal(isInspectorOverview({ selectionEmpty: false, searching: false, category: 'tab-more', hasGroups: true }), true)
  assert.equal(isInspectorOverview({ selectionEmpty: false, searching: false, category: 'general', hasGroups: false }), true)
  assert.equal(isInspectorOverview({ selectionEmpty: false, searching: true, category: 'general', hasGroups: false }), false)
  assert.equal(isInspectorOverview({ selectionEmpty: true, searching: false, category: 'general', hasGroups: false }), false)
  assert.equal(isInspectorOverview({ selectionEmpty: false, searching: false, category: 'tab-video', hasGroups: true }), false)
})

test('tabs category pins and section ids', () => {
  assert.deepEqual(inspectorTabIds(false, ['a', 'b']), ['a', 'b'])
  assert.deepEqual(inspectorTabIds(true, ['a']), [INSPECTOR_PINNED, 'a'])
  assert.equal(inspectorTabLabel({ id: INSPECTOR_PINNED, groupLabel: 'X', categoryLabel: 'Y' }), '★ Pinned')
  assert.equal(inspectorTabLabel({ id: 'tab-video', groupLabel: 'Video', categoryLabel: 'Effects' }), 'Video')
  assert.equal(inspectorTabLabel({ id: 'effects', groupLabel: undefined, categoryLabel: 'Effects' }), 'Effects')

  const groups: InspectorTabGroup[] = [
    { id: 'tab-video', label: 'Video', categories: ['effects'] },
    { id: 'tab-more', label: 'More', categories: ['general'] }
  ]
  assert.equal(
    resolveInspectorCategory({ savedCategory: INSPECTOR_PINNED, hasPins: true, groups, categories: ['effects', 'general'], viewKind: 'clip' }),
    INSPECTOR_PINNED
  )
  assert.equal(
    resolveInspectorCategory({ savedCategory: 'effects', hasPins: false, groups, categories: ['effects', 'general'], viewKind: 'clip' }),
    'tab-video'
  )
  assert.equal(
    resolveInspectorCategory({ savedCategory: 'effects', hasPins: false, groups: null, categories: ['effects', 'general'], viewKind: 'clip' }),
    'effects'
  )

  assert.deepEqual(
    sectionIdsForCategory({
      cat: INSPECTOR_PINNED,
      pins: ['a', 'missing', 'b'],
      availableHas: (id) => id === 'a' || id === 'b',
      groupCategories: null,
      sectionsOf: () => []
    }),
    ['a', 'b']
  )
  assert.deepEqual(
    sectionIdsForCategory({
      cat: 'tab-video',
      pins: [],
      availableHas: (id) => id === 'fx',
      groupCategories: ['effects'],
      sectionsOf: (c) => (c === 'effects' ? ['fx', 'gone'] : [])
    }),
    ['fx']
  )
})

test('panel key and reveal mode', () => {
  assert.equal(inspectorPanelKeyAction({ studio: true, ctrlOrMeta: true, alt: false, shift: false, key: '1' }), 'montage')
  assert.equal(inspectorPanelKeyAction({ studio: true, ctrlOrMeta: true, alt: false, shift: false, key: '2' }), 'selection')
  assert.equal(inspectorPanelKeyAction({ studio: false, ctrlOrMeta: true, alt: false, shift: false, key: '1' }), null)
  assert.equal(inspectorPanelKeyAction({ studio: true, ctrlOrMeta: true, alt: true, shift: false, key: '1' }), null)
  assert.equal(inspectorPanelKeyAction({ studio: true, ctrlOrMeta: false, alt: false, shift: false, key: '1' }), null)

  assert.equal(inspectorRevealMode({ studio: true, hasSelection: true, projectOnly: false }), 'selection')
  assert.equal(inspectorRevealMode({ studio: true, hasSelection: false, projectOnly: true }), 'montage')
  assert.equal(inspectorRevealMode({ studio: true, hasSelection: false, projectOnly: false }), null)
  assert.equal(inspectorRevealMode({ studio: false, hasSelection: true, projectOnly: true }), null)
})

test('inspectorStudioTitlePath', () => {
  assert.equal(inspectorStudioTitlePath({ mode: 'selection', hasSelection: true, hasHeadCard: true }), 'selection-card')
  assert.equal(inspectorStudioTitlePath({ mode: 'selection', hasSelection: true, hasHeadCard: false }), 'title')
  assert.equal(inspectorStudioTitlePath({ mode: 'montage', hasSelection: true, hasHeadCard: true }), 'title')
})
