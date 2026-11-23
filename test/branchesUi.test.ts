import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { activeBranch, branchInfos, canDelete, createNewBranch, mergeFrom, nextBranch, planMergeFrom, removeBranch, renameBranchTo, switchToBranch } from '../src/renderer/src/store/branches'
import { createElement } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { BranchPicker, ConflictChoice, branchDeleteReason } from '../src/renderer/src/components/BranchesDialog'
import { COMMANDS } from '../src/shared/commands'
import { MENU_MODEL } from '../src/shared/menuModel'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (id: string): MediaItem => ({ id, path: `C:/lib/${id}.jpg`, name: id, kind: 'image', naturalDuration: null, width: 1920, height: 1080, durationOverride: 2, filter: 'inherit', panels: [] })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout: 1 as const }
  const r = { media: ['a', 'b', 'c'].map(item), audio: [], render, panels: normalizePanels([], 1), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}
const clip = (p: Project) => p.arrangement.scenes[0].panels[0].clips[0]
const state = (): Project => store.getState().project

test('create, switch, rename: each one undo step; main cannot be deleted; media untouched', () => {
  store.load(project(), null)
  const media = JSON.stringify(state().media)
  assert.equal(createNewBranch('Alt cut'), null)
  assert.equal(branchInfos().length, 2)
  assert.equal(activeBranch().name, 'main')
  assert.match(createNewBranch('alt cut') ?? '', /name/)
  store.edit('Change', (d) => { d.arrangement.scenes[0].panels[0].clips[0].duration = 4.25 })
  const alt = branchInfos().find((b) => b.name === 'Alt cut')!
  assert.equal(switchToBranch(alt.id), null)
  assert.notEqual(clip(state()).duration, 4.25)
  store.undo()
  assert.equal(activeBranch().name, 'main')
  assert.equal(clip(state()).duration, 4.25)
  assert.equal(renameBranchTo(alt.id, 'Renamed'), null)
  assert.equal(canDelete(state(), 'main'), false)
  assert.match(removeBranch('main') ?? '', /cannot be deleted/)
  assert.equal(removeBranch(alt.id), null)
  assert.equal(branchInfos().length, 1)
  assert.equal(JSON.stringify(state().media), media)
  assert.match(nextBranch() ?? '', /first/)
})

test('merge: plan lists changes, selected change applies as one undo step, conflicts need an explicit choice', () => {
  store.load(project(), null)
  assert.equal(createNewBranch('Side'), null)
  const side = branchInfos().find((b) => b.name === 'Side')!
  assert.equal(switchToBranch(side.id), null)
  store.edit('Side edit', (d) => { d.arrangement.scenes[0].panels[0].clips[0].duration = 3.5 })
  const id = clip(state()).id
  assert.equal(switchToBranch('main'), null)
  const plan = planMergeFrom(state(), side.id)!
  assert.equal(plan.items.length, 1)
  assert.equal(plan.items[0].action, 'apply')
  assert.match(mergeFrom(side.id, { keys: [] }).error ?? '', /Nothing/)
  const before = clip(state()).duration
  const out = mergeFrom(side.id, {})
  assert.equal(out.error, null)
  assert.equal(clip(state()).id, id)
  assert.equal(clip(state()).duration, 3.5)
  store.undo()
  assert.equal(clip(state()).duration, before)
  assert.match(mergeFrom('main', {}).error ?? '', /itself/)
})

test('branch commands are registered once each', () => {
  const ids = COMMANDS.filter((c) => c.id.startsWith('branch.')).map((c) => c.id).sort()
  assert.deepEqual(ids, ['branch.compare', 'branch.create', 'branch.delete', 'branch.manage', 'branch.merge', 'branch.rename', 'branch.resolveConflict', 'branch.switch'])
})

test('File > Branches lists only the five distinct entries; rename/delete/conflicts stay in Ctrl K (U1)', () => {
  const file = MENU_MODEL.find((m) => m.label === 'File')!
  const sub = file.items.find((e) => 'submenu' in e && e.submenu === 'Branches') as { items: { command?: string }[] }
  assert.deepEqual(sub.items.map((e) => e.command), ['branch.manage', 'branch.create', 'branch.switch', 'branch.compare', 'branch.merge'])
})

test('branch picker and conflict choice are radio selections with checked state, not action buttons (D2/D4)', () => {
  const pick = html(createElement(BranchPicker, { label: 'Merge from branch', value: 'b2', branches: [{ id: 'b1', name: 'Alt cut' }, { id: 'b2', name: 'Short' }], onChange: () => {} }))
  assert.match(pick, /role="radiogroup" aria-label="Merge from branch"/)
  assert.doesNotMatch(pick, /<button/)
  assert.equal((pick.match(/type="radio"/g) ?? []).length, 2)
  assert.match(pick, /checked=""[^>]*\/>Short/)
  assert.doesNotMatch(pick, /checked=""[^>]*\/>Alt cut/)
  const none = html(createElement(ConflictChoice, { item: 'Clip 1', value: undefined, onChange: () => {} }))
  assert.match(none, /aria-label="Which version of Clip 1"/)
  assert.doesNotMatch(none, /checked/)
  const theirs = html(createElement(ConflictChoice, { item: 'Clip 1', value: 'take-theirs', onChange: () => {} }))
  assert.match(theirs, /checked=""[^>]*\/>Take theirs/)
  assert.doesNotMatch(theirs, /checked=""[^>]*\/>Keep mine/)
})

test('disabled Delete has a visible reason for main and for the viewed branch (D9); compare text is truthful (D5)', () => {
  assert.match(branchDeleteReason(true, true), /main branch cannot be deleted/)
  assert.match(branchDeleteReason(false, true), /Show another branch first/)
  const compare = COMMANDS.find((c) => c.id === 'branch.compare')!
  assert.match(compare.description, /show either one in the preview/)
})
