import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PANELS, PANEL_SECTIONS, PANEL_TITLES, VIEW_READY } from '../src/shared/workspace'
import { CENTER_MIN, ROW1_MIN } from '../src/shared/advancedLayout'
import {
  allPanels, canPopOut, layoutKey, panelById, panelOfSection, panelSections, panelsForStudio, panelsInDock, panelTitle, registerPanel, validatePanels
} from '../src/shared/panelRegistry'

// ARCH-B1 parity (G1 D3(a)): popOut() per panel id, frozen at the moment the registry went live. A change here is a change
// to what can pop out (main's popOut, ViewApp's ready state, AdvancedView's region pop-out buttons) and needs review.
const POP_OUT_AT_B1: Record<string, boolean> = {
  library: true, preview: false, timeline: true, properties: true, mixer: true, jobs: true, browser: true,
  transport: true, arrangement: true, musicMixer: true, pianoRoll: true, history: true, editIndex: true
}

test('parity: canPopOut per panel id equals the pre-B1 VIEW_READY result and the frozen table', () => {
  assert.deepEqual(Object.keys(POP_OUT_AT_B1).sort(), [...PANELS].sort())
  for (const id of PANELS) {
    assert.equal(canPopOut(id), VIEW_READY.includes(id), id)
    assert.equal(canPopOut(id), POP_OUT_AT_B1[id], id)
    assert.equal(panelById(id)?.popOut, POP_OUT_AT_B1[id] ? 'view-ready' : 'docked-only', id)
  }
  for (const bad of ['', 'nope', 'properties:sound', 'drumEditor', '__proto__']) assert.equal(canPopOut(bad), false, bad)
})

test('parity: titles and sections equal the workspace tables; sections map back to their panel', () => {
  for (const id of PANELS) {
    assert.equal(panelTitle(id), PANEL_TITLES[id])
    assert.deepEqual([...panelSections(id)], [...PANEL_SECTIONS[id]])
    for (const s of PANEL_SECTIONS[id]) assert.equal(panelOfSection(s), id)
  }
  assert.equal(panelOfSection('nope'), undefined)
})

test('call sites read the registry, not VIEW_READY / PANEL_SECTIONS directly', () => {
  for (const f of ['src/renderer/src/components/AdvancedView.tsx', 'src/renderer/src/ViewApp.tsx', 'src/main/workspaceWindows.ts']) {
    const src = readFileSync(f, 'utf8')
    assert.match(src, /shared\/panelRegistry'/, f)
    assert.doesNotMatch(src, /\bVIEW_READY\b|\bPANEL_SECTIONS\b|\bPANEL_TITLES\b/, f)
  }
})

test('every built-in panel validates; minimum sizes follow the region (centre height = ROW1_MIN)', () => {
  assert.deepEqual(validatePanels(), [])
  for (const id of PANELS) {
    const d = panelById(id)!
    assert.ok(d.minSize.width > 0 && d.minSize.height > 0)
  }
  assert.deepEqual(panelById('preview')!.minSize, { width: CENTER_MIN, height: ROW1_MIN })
})

test('studios and docks select panels', () => {
  assert.ok(panelsForStudio('video').some((p) => p.id === 'timeline'))
  assert.ok(!panelsForStudio('video').some((p) => p.id === 'arrangement'))
  assert.ok(panelsForStudio('music').some((p) => p.id === 'arrangement'))
  assert.deepEqual(panelsInDock('video', 'right').map((p) => p.id), ['properties'])
})

test('registerPanel adds a panel, rejects bad entries and never replaces a built-in', () => {
  const n = allPanels().length
  const base = { version: 1 as const, availability: { studios: ['lighting'] }, region: 'right', minSize: { width: 200, height: 100 }, sections: [], popOut: 'view-ready' as const }
  assert.ok(registerPanel({ ...base, id: 'x', title: '' }).some((e) => e.field === 'title'))
  assert.ok(registerPanel({ ...base, id: 'y', title: 'Y', sections: ['a', 'a'] }).some((e) => e.field === 'sections'))
  const dup = registerPanel({ ...base, id: 'preview', title: 'Preview', availability: { studios: 'all' } })
  assert.deepEqual(dup.map((e) => e.problem), ['already registered'])
  assert.equal(canPopOut('preview'), false, 'a built-in is never switched to view-ready by re-registration')
  const sections = ['one']
  assert.deepEqual(registerPanel({ ...base, id: 'lights', title: 'Lights', sections }), [])
  sections.push('two')
  assert.deepEqual([...panelSections('lights')], ['one'], 'stored copy')
  assert.equal(allPanels().length, n + 1)
  assert.equal(panelsForStudio('lighting')[0].id, 'lights')
})

test('layout keys are per studio and profile', () => {
  assert.equal(layoutKey('video'), 'video/default')
  assert.notEqual(layoutKey('video', 'a'), layoutKey('music', 'a'))
})
