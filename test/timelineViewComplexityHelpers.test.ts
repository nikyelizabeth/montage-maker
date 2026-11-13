import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  editKeyDecision,
  jumpMatchStatus,
  overviewStorageFlag,
  timelineHasSelection,
  timelineMusicOnlyHint
} from '../src/renderer/src/components/timelineViewComplexityHelpers'

test('overviewStorageFlag', () => {
  assert.equal(overviewStorageFlag(true), '1')
  assert.equal(overviewStorageFlag(false), '0')
})

test('timelineHasSelection', () => {
  assert.equal(timelineHasSelection(0, false), false)
  assert.equal(timelineHasSelection(1, false), true)
  assert.equal(timelineHasSelection(0, true), true)
})

test('jumpMatchStatus', () => {
  assert.equal(jumpMatchStatus(0), 'No match')
  assert.equal(jumpMatchStatus(1), '1 match')
  assert.equal(jumpMatchStatus(2), '2 matches')
  assert.equal(jumpMatchStatus(500), '500+ matches')
})

test('timelineMusicOnlyHint', () => {
  assert.equal(timelineMusicOnlyHint('split', true, 0), 'split the selected music at the playhead')
  assert.equal(timelineMusicOnlyHint('remove', true, 0), 'remove the selected music clip')
  assert.equal(timelineMusicOnlyHint('split', true, 1), null)
  assert.equal(timelineMusicOnlyHint('split', false, 0), null)
})

test('editKeyDecision covers primary paths', () => {
  const base = {
    editable: true,
    k: 's',
    ctrl: false,
    shift: false,
    textFocused: false,
    hasTextSel: false,
    hasClipKeys: false,
    clipKeyCount: 0,
    hasMusicSelection: false,
    textExists: true,
    textLocked: false,
    focusMatchesTextOcc: false
  }
  assert.equal(editKeyDecision({ ...base, editable: false }).type, 'none')
  assert.equal(editKeyDecision({ ...base, k: 's' }).type, 'split')
  assert.equal(editKeyDecision({ ...base, k: 'delete' }).type, 'removeSelected')
  assert.equal(editKeyDecision({ ...base, k: 'd', ctrl: true }).type, 'duplicate')
  assert.equal(editKeyDecision({ ...base, k: 'a', ctrl: true }).type, 'selectAll')
  assert.equal(editKeyDecision({ ...base, k: 'c' }).type, 'toggleBlade')
  assert.equal(editKeyDecision({ ...base, k: 'm' }).type, 'addMarker')
  assert.equal(editKeyDecision({ ...base, k: 'b', ctrl: true }).type, 'bladeSelected')
  assert.equal(editKeyDecision({ ...base, k: 'k', ctrl: true, shift: true }).type, 'bladeAll')
  assert.equal(editKeyDecision({ ...base, k: 'b', ctrl: true, hasMusicSelection: true }).type, 'bladeMusic')
  assert.equal(editKeyDecision({ ...base, k: 'delete', hasMusicSelection: true }).type, 'removeMusic')
  assert.equal(editKeyDecision({ ...base, k: 'k', hasClipKeys: true, clipKeyCount: 1 }).type, 'addKey')
  assert.equal(editKeyDecision({ ...base, k: 'k', hasClipKeys: true, clipKeyCount: 2 }).type, 'none')
  assert.equal(
    editKeyDecision({
      ...base,
      textFocused: true,
      hasTextSel: true,
      k: 's'
    }).type,
    'textSplit'
  )
  assert.equal(
    editKeyDecision({
      ...base,
      textFocused: true,
      hasTextSel: true,
      k: 'delete',
      textLocked: true
    }).type,
    'textLocked'
  )
  assert.equal(
    editKeyDecision({
      ...base,
      textFocused: true,
      hasTextSel: true,
      k: 'delete',
      focusMatchesTextOcc: true
    }).type,
    'textSkip'
  )
  assert.equal(
    editKeyDecision({
      ...base,
      textFocused: true,
      hasTextSel: true,
      k: 'delete'
    }).type,
    'textRemove'
  )
  assert.equal(
    editKeyDecision({
      ...base,
      textFocused: true,
      hasTextSel: true,
      k: 's',
      textExists: false
    }).type,
    'textMissing'
  )
})
